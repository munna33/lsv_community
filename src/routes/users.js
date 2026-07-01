const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();
var { admin, db } = require('../config/firebase');

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';

router.get('/', (req, res) => {
    res.send('User route is active');
});

router.post('/createUser', async (req, res) => {
    const {
        uid,
        first_name,
        last_name,
        villa_no,
        contact_no,
        vehicles,
        no_of_people
    } = req.body;

    if (!first_name || !villa_no || !contact_no || !no_of_people) {
        return res.status(400).json({
            error: 'first_name, villa_no, contact_no, and no_of_people are required'
        });
    }

    const normalizedFirstName = first_name.toString().trim().toLowerCase();
    const credentialBase = `${normalizedFirstName}${villa_no}`;
    const userName = credentialBase;
    const password = credentialBase + '@12345';
    const userId = uid || first_name.toString().charAt(0).toUpperCase() + last_name.toString().charAt(0).toUpperCase() + villa_no.toString().toLowerCase();

    try {
        const userRef = db.collection('user_details').doc(userId);
        const existingDoc = await userRef.get();

        if (existingDoc.exists) {
            return res.status(409).json({
                error: 'User already exists with this uid'
            });
        }

        const userData = {
            uid: userName,
            first_name,
            last_name,
            villa_no,
            contact_no,
            vehicles: vehicles || [],
            no_of_people,
            userName,
            password
        };

        await userRef.set(userData);

        const responseUser = { ...userData };
        delete responseUser.password;

        res.status(201).json({
            message: 'User created successfully',
            user: responseUser
        });
    } catch (error) {
        console.error('Error creating user:', error);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

router.post('/authorize', async (req, res) => {
    const { userName, contact_no } = req.body;

    if (!userName || !contact_no) {
        return res.status(400).json({ error: 'userName and contact_no are required' });
    }

    try {
        const querySnapshot = await db.collection('user_details')
            .where('userName', '==', userName)
            .where('contact_no', '==', contact_no)
            .limit(1)
            .get();

        if (querySnapshot.empty) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data();

        const token = jwt.sign(
            { uid: userDoc.id, userName: userData.userName, contact_no: userData.contact_no, },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        res.json({ token,user: { uid: userDoc.id, first_name: userData.first_name, last_name: userData.last_name, villa_no: userData.villa_no, contact_no: userData.contact_no, vehicles: userData.vehicles, no_of_people: userData.no_of_people } });
    } catch (error) {
        console.error('Error authorizing user:', error);
        res.status(500).json({ error: 'Failed to authorize user' });
    }
});

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Authorization token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }

        req.user = decoded;
        next();
    });
}

router.get('/getUser', authenticateToken, async (req, res) => {
    try {
        const userDoc = await db.collection('user_details').doc(req.user.uid).get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        const userData = userDoc.data();
        const sanitizedUserData = { ...userData };
        delete sanitizedUserData.password;

        res.json({
            uid: userDoc.id,
            ...sanitizedUserData
        });
    } catch (error) {
        console.error('Error fetching user data:', error);
        res.status(500).json({ error: 'Failed to fetch user data' });
    }
});

router.patch('/updateUser', authenticateToken, async (req, res) => {
    const {
        first_name,
        last_name,
        villa_no,
        contact_no,
        vehicles,
        no_of_people
    } = req.body;

    if (!first_name && !last_name && !villa_no && !contact_no && !vehicles && !no_of_people) {
        return res.status(400).json({ error: 'At least one field must be provided for update' });
    }

    try {
        const userRef = db.collection('user_details').doc(req.user.uid);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        const existingData = userDoc.data();
        const updates = {};

        if (first_name) updates.first_name = first_name;
        if (last_name) updates.last_name = last_name;
        if (villa_no) updates.villa_no = villa_no;
        if (contact_no) updates.contact_no = contact_no;
        if (vehicles) updates.vehicles = vehicles;
        if (no_of_people) updates.no_of_people = no_of_people;

        if (first_name || villa_no) {
            const normalizedFirstName = (first_name || existingData.first_name).toString().trim().toLowerCase();
            const effectiveVillaNo = villa_no || existingData.villa_no;
            updates.userName = `${normalizedFirstName}${effectiveVillaNo}`;
        }

        await userRef.update(updates);

        const updatedUserDoc = await userRef.get();
        const updatedUserData = updatedUserDoc.data();
        const sanitizedResponse = { ...updatedUserData };
        delete sanitizedResponse.password;

        res.json({
            message: 'User updated successfully',
            user: {
                uid: updatedUserDoc.id,
                ...sanitizedResponse
            }
        });
    } catch (error) {
        console.error('Error updating user data:', error);
        res.status(500).json({ error: 'Failed to update user data' });
    }
});

module.exports = router;
