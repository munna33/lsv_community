var express = require('express');
var cors = require('cors');
var bodyParser = require('body-parser');
var app = express();
var server = require('./server');
var userRoute = require('./routes/users');
var communityRoute = require('./routes/community');
var paymentsRoute = require('./routes/payments');
var villasRoute = require('./routes/villas');
var reportsRoute = require('./routes/reports');
var concernsRoute = require('./routes/concerns');

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use('/api/user', userRoute);
app.use('/api/community', communityRoute);
app.use('/api/payments', paymentsRoute);
app.use('/api/villas', villasRoute);
// app.use('/api/reports', reportsRoute);
app.use('/api/concerns', concernsRoute);
let port = process.env.PORT || 5001;
app.listen(port, () => {
    console.log(`server is running on port: ${port}`);
});