const session = require('express-session');
const {MongoStore} = require('connect-mongo');

const sessionMiddleware = session({
  name : 'kiwo.sid',

  secret : process.env.SESSION_SECRET,

  resave : false,
  saveUninitialized : false,

  store : MongoStore.create({
    mongoUrl : process.env.MONGO_URI,
    collectionName : "sessions",
  }),

  cookie : {
    httpOnly : true,
    secure : process.env.NODE_ENV === 'production',
    sameSite : "lax",
    maxAge : 7 * 24 * 60 * 60 * 1000,
  },
});

module.exports = sessionMiddleware;