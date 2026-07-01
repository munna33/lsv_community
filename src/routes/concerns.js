const express = require("express");
const router = express.Router();
var { admin, db } = require("../config/firebase");

router.post("/createConcern", async (req, res) => {
  const { type, description, user, communityId, status } = req.body;
  if (!type || !description || !user || !communityId) {
    return res.status(400).json({ error: "Type, description, user, and communityId are required" });
  }
  try {
    const newConcern = {
        type,
        description,
        communityId,
        status: status || "pending",
        createdAt: new Date().toISOString(),
        createdBy: user || null
    };
    const concernRef = await db.collection("concerns").add(newConcern);
    res.status(201).json({ id: concernRef.id, ...newConcern });
  } catch (error) {
    console.error("Error creating concern:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/getConcerns", async (req, res) => {
  try {
    const concernsRef = db.collection("concerns");
    const snapshot = await concernsRef.get();
    if (snapshot.empty) {
        return res.status(404).json({ error: "No concerns found" });
    }
    const concerns = [];
    snapshot.forEach((doc) => {
        concerns.push({ id: doc.id, ...doc.data() });
    });
    res.status(200).json(concerns);
  } catch (error) {
    console.error("Error fetching concerns:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/updateConcern/:id", async (req, res) => {
    const concernId = req.params.id;
    const { type, description, status, user } = req.body;
    try {
        const concernRef = db.collection("concerns").doc(concernId);
        const concernDoc = await concernRef.get();
        if (!concernDoc.exists) {
            return res.status(404).json({ error: "Concern not found" });
        }
        const updatedConcern = {
            type: type || concernDoc.data().type,
            description: description || concernDoc.data().description
        };
        if (status) {
            updatedConcern.status = status;
        }
        updatedConcern.updatedAt = new Date().toISOString();
        updatedConcern.updatedBy = user || req.user || null;
        await concernRef.update(updatedConcern);
        res.status(200).json({ id: concernId, ...updatedConcern });
    } catch (error) {
        console.error("Error updating concern:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});

router.delete("/deleteConcern/:id", async (req, res) => {
    const concernId = req.params.id;
    try {
        const concernRef = db.collection("concerns").doc(concernId);
        const concernDoc = await concernRef.get();
        if (!concernDoc.exists) {
            return res.status(404).json({ error: "Concern not found" });
        }
        await concernRef.delete();
        res.status(200).json({ message: "Concern deleted successfully" });
    } catch (error) {
        console.error("Error deleting concern:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});


module.exports = router;