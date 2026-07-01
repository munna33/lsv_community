const express = require("express");
const router = express.Router();
const { db } = require("../config/firebase");

/**
 * @route   POST /api/villas/addVilla
 * @desc    Add a new villa
 * @access  Public
 */
router.post("/addVilla", async (req, res) => {
  const { villa_no, ownerName, contact_no, status, occupation_date } = req.body;
  if (!villa_no || !ownerName || !contact_no) {
    return res.status(400).json({ error: "villa_no, ownerName, and contact_no are required" });
  }

  try {
    const villaRef = db.collection("villas").doc(String(villa_no));
    const doc = await villaRef.get();

    if (doc.exists) {
      return res.status(400).json({ error: `Villa with number ${villa_no} already exists.` });
    }

    const newVilla = {
      villa_no,
      ownerName,
      contact_no,
      status: status || "Not Yet Occupied",
      occupation_date: occupation_date || null,
      createdAt: new Date().toISOString(),
    };

    await villaRef.set(newVilla);
    res.status(201).json({ id: villaRef.id, ...newVilla });
  } catch (error) {
    console.error("Error creating villa:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route   GET /api/villas/getVillas
 * @desc    Get all villas
 * @access  Public
 */
router.get("/getVillas", async (req, res) => {
  try {
    const snapshot = await db.collection("villas").get();
    if (snapshot.empty) {
      return res.status(404).json({ error: "No villas found" });
    }
    const villas = [];
    snapshot.forEach((doc) => {
      villas.push({ id: doc.id, ...doc.data() });
    });
    res.status(200).json(villas);
  } catch (error) {
    console.error("Error fetching villas:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route   PUT /api/villas/updateVilla/:villaNo
 * @desc    Update a villa
 * @access  Public
 */
router.put("/updateVilla/:villaNo", async (req, res) => {
  const { villaNo } = req.params;
  const updateData = req.body;

  try {
    const villaRef = db.collection("villas").doc(villaNo);
    const doc = await villaRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: "Villa not found" });
    }

    await villaRef.update({ ...updateData, updatedAt: new Date().toISOString() });
    const updatedDoc = await villaRef.get();
    res.status(200).json({ id: updatedDoc.id, ...updatedDoc.data() });
  } catch (error) {
    console.error("Error updating villa:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * @route   DELETE /api/villas/deleteVilla/:villaNo
 * @desc    Delete a villa
 * @access  Public
 */
router.delete("/deleteVilla/:villaNo", async (req, res) => {
  const { villaNo } = req.params;

  try {
    const villaRef = db.collection("villas").doc(villaNo);
    const doc = await villaRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: "Villa not found" });
    }

    await villaRef.delete();
    res.status(200).json({ message: "Villa deleted successfully" });
  } catch (error) {
    console.error("Error deleting villa:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;