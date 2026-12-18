const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const {createHmac}=require("node:crypto");

// connect-mongo normally upserts on every save. Only a newly generated
// session may insert. A late write from an old request must never reinsert it.
class SessionStore extends MongoStore {
  loaded = new WeakSet();

  createSession(req, data) {
    const existing = super.createSession(req, data);
    this.loaded.add(existing);
    return existing;
  }

  set(sid, value, done = () => {}) {
    if (!this.loaded.has(value)) {
      this.loaded.add(value);
      return super.set(sid, value, done);
    }
    this.collectionP.then(collection => collection.updateOne(
      { _id: this.computeStorageId(sid), expires: { $gt: new Date() } },
      { $set: { session: this.transformFunctions.serialize(value), expires: value.cookie.expires } }
    )).then(({ matchedCount }) => {
      if (matchedCount) return done();
      done(Object.assign(new Error("Session expired. Please sign in again."), {statusCode: 401}));
    }, done);
  }
}

module.exports = function sessions(role, store) {
 const name = "kiwo."+role+".sid";
 const middleware=session({
 name,
 secret:createHmac("sha256",process.env.SESSION_SECRET).update(name).digest("hex"),
 resave:false,saveUninitialized:false,
 store:store || new SessionStore({mongoUrl:process.env.MONGO_URI,collectionName:role+"_sessions"}),
 cookie:{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:7*86400000}
 });
 return (req,res,next)=>{
 req.sessionRole=role;
 req.sessionCookie=name;
 middleware(req,res,next);
 };
};
