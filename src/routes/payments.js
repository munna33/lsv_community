const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");
const admin = require("firebase-admin");

/**
 * @route   POST /api/payments/addPayment
 * @desc    Add a new payment
 * @access  Public
 */
router.post("/addPayment", async (req, res) => {
  const { villa_no, maintanance_amount, status, date, attachment } = req.body;
  if (!villa_no || !maintanance_amount || !date) {
    return res.status(400).json({ error: "villa_no, maintanance_amount and date are required" });
  }
  try {
    const paymentDate = new Date(date);
    const year = paymentDate.getFullYear().toString();
    const month = paymentDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();

    const newPayment = {
      villa_no,
      maintanance_amount,
      date,
      attachment: attachment || null,
      status: status || "processing",
    };

    const yearRef = db.collection("community_payments").doc(year);
    const yearDoc = await yearRef.get();

    try {
        await db.runTransaction(async (transaction) => {
            const yearDoc = await transaction.get(yearRef);
            if (!yearDoc.exists) {
                transaction.set(yearRef, { [month]: [newPayment] });
                return;
            }

            const yearData = yearDoc.data();
            const monthPayments = yearData[month] || [];

            // Prevent duplicate entries for the same villa in the same month
            if (monthPayments.some(p => p.villa_no === villa_no)) {
                throw new Error(`Payment for villa_no ${villa_no} already exists for ${month}, ${year}.`);
            }
            transaction.update(yearRef, { [month]: [...monthPayments, newPayment] });
        });
    } catch(error) {
        if (error.message.includes("already exists")) {
            return res.status(400).json({ error: error.message });
        }
        throw error; // rethrow other errors
    }
    res.status(201).json(newPayment);
  } catch (error) {
    console.error("Error creating payment:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route   GET /api/payments/getPaymentDetails
 * @desc    Get all payment details
 * @access  Public
 */
router.get("/getPaymentDetails", async (req, res) => {
  try {
    const snapshot = await db.collection("community_payments").get();
    if (snapshot.empty) {
      return res.status(404).json({ error: "No payments found" });
    }
    const payments = [];
    let communityDeposits = {};

    snapshot.forEach((doc) => {
      if (doc.id === 'community_deposits') {
        communityDeposits = { id: doc.id, ...doc.data() };
      } else {
        payments.push({ id: doc.id, ...doc.data() });
      }
    });

    // Sort by year (document ID) in descending order
    payments.sort((a, b) => b.id.localeCompare(a.id));

    const response = {
      community: communityDeposits,
      payments: payments
    };

    res.status(200).json(response);
  } catch (error) {
    console.error("Error fetching payments:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route   GET /api/payments/getPaymentDetails/:id
 * @desc    Get single payment details
 * @access  Public
 */
router.get("/getPaymentDetails/:id", async (req, res) => {
    const { id: year } = req.params;
    try {
        const paymentDoc = await db.collection("community_payments").doc(year).get();
        if (!paymentDoc.exists) {
            return res.status(404).json({ error: "No payments found for the specified year" });
        }
        const yearData = paymentDoc.data();
        let response = {};
        response[paymentDoc.id] = {
            ...Object.keys(yearData).sort((a, b) => {
                const monthOrder = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
                return monthOrder.indexOf(a) - monthOrder.indexOf(b);
            }).reduce((obj, key) => { obj[key] = yearData[key]; return obj; }, {})
        };
        // const response = {
        //     id: paymentDoc.id,
        //     ...Object.keys(yearData).sort((a, b) => {
        //         const monthOrder = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
        //         return monthOrder.indexOf(a) - monthOrder.indexOf(b);
        //     }).reduce((obj, key) => { obj[key] = yearData[key]; return obj; }, {})
        // };
        res.status(200).json(response);
    } catch (error) {
        console.error("Error fetching payment details:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

/**
 * @route   PUT /api/payments/updatePayment/:id
 * @desc    Update a payment
 * @access  Public
 */
router.put("/updatePayment/:id", async (req, res) => {
    const { id: year } = req.params;
    const { month, villa_no, ...updateData } = req.body;

    if (!month || !villa_no) {
        return res.status(400).json({ error: "Month and villa_no are required for updating a payment." });
    }

    try {
        const yearRef = db.collection("community_payments").doc(year);
        const yearDoc = await yearRef.get();

        if (!yearDoc.exists || !yearDoc.data()[month]) {
            return res.status(404).json({ error: "No payments found for the specified year and month." });
        }

        const monthPayments = yearDoc.data()[month];
        let paymentFound = false;
        const updatedPayments = monthPayments.map(payment => {
            if (payment.villa_no === villa_no) {
                paymentFound = true;
                return { ...payment, ...updateData };
            }
            return payment;
        });

        if (!paymentFound) {
            return res.status(404).json({ error: "Payment for the specified villa not found in that month." });
        }

        await yearRef.update({ [month]: updatedPayments });

        res.status(200).json({ message: "Payment updated successfully." });
    } catch (error) {
        console.error("Error updating payment:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

/**
 * @route   DELETE /api/payments/deletePayment
 * @desc    Delete a payment
 * @access  Public
 */
router.delete("/deletePayment", async (req, res) => {
    const { year, month, villa_no } = req.body;

    if (!year || !month || !villa_no) {
        return res.status(400).json({ error: "Year, month, and villa_no are required to delete a payment." });
    }

    try {
        const yearRef = db.collection("community_payments").doc(year);
        const yearDoc = await yearRef.get();

        if (!yearDoc.exists || !yearDoc.data()[month]) {
            return res.status(404).json({ error: "No payments found for the specified year and month." });
        }

        const monthPayments = yearDoc.data()[month];
        const initialLength = monthPayments.length;
        const updatedPayments = monthPayments.filter(p => p.villa_no !== villa_no);

        if (updatedPayments.length === initialLength) {
            return res.status(404).json({ error: "Payment for the specified villa not found." });
        }

        await yearRef.update({ [month]: updatedPayments });

        res.status(200).json({ message: "Payment deleted successfully." });
    } catch (error) {
        console.error("Error deleting payment:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

module.exports = router;