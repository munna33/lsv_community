const express = require("express");
const router = express.Router();
var { admin, db } = require("../config/firebase");

router.get("/getCommunityDetails", async (req, res) => {
  try {
    const communityRef = db.collection("community_details");
    const snapshot = await communityRef.get();
    if (snapshot.empty) {
      return res.status(404).json({ error: "No community details found" });
    }
    const communityDetails = [];
    snapshot.forEach((doc) => {
      communityDetails.push({ id: doc.id, ...doc.data() });
    });
    res.status(200).json(communityDetails);
  } catch (error) {
    console.error("Error fetching community details:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/createCommunity", async (req, res) => {
  const { name, location, description, totalVillas, occupiedVillas, totalResidents, representatives, contactInfo, address, amenities, rules, events} = req.body;
  
  // Validate required fields
  if (!name || !location || !description) {
    return res.status(400).json({ 
      error: "Name, location, and description are required" 
    });
  }
  
  try {
    const newCommunity = {
      name,
      location,
      description,
      totalVillas: totalVillas || 0,
      occupiedVillas: occupiedVillas || 0,
      totalResidents: totalResidents || 0,
      representatives: representatives || {},
      contactInfo: contactInfo || {},
      address: address || "",
      amenities: amenities || [],
      rules: rules || [],
      events: events || [],
      createdAt: new Date().toISOString(),
      createdBy: req.user || null,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user || null,
    };
    
    const communityRef = await db.collection("community_details").add(newCommunity);
    res.status(201).json({ id: communityRef.id, ...newCommunity });
  } catch (error) {
    console.error("Error creating community:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/updateCommunity/:id", async (req, res) => {
  const { id } = req.params;
  const { name, location, description, totalVillas, occupiedVillas, totalResidents, representatives, contactInfo } = req.body;

  try {
    const communityRef = db.collection("community_details").doc(id);
    const communityDoc = await communityRef.get();
    
    if (!communityDoc.exists) {
      return res.status(404).json({ error: "Community not found" });
    }

    // Build updates object with provided fields
    const updates = {};
    const allowedFields = { name, location, description, totalVillas, occupiedVillas, totalResidents, representatives, contactInfo };
    
    Object.entries(allowedFields).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        updates[key] = value;
      }
    });

    // Ensure at least one field is being updated
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: "At least one field must be provided for update",
      });
    }

    // Add system fields
    updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
    updates.updatedBy = req.user ? req.user.uid : null;

    await communityRef.update(updates);
    res.status(200).json({ message: "Community updated successfully", data: { id, ...updates } });
  } catch (error) {
    console.error("Error updating community:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
