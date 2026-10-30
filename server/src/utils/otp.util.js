const crypto = require("node:crypto");

function generateOtp(){
  return crypto.randomInt(0,1000000)
          .toString()
          .padStart(6,"0");
}


function hashOtp(code , userId , purpose){
  if(!process.env.OTP_SECRET){
    throw new Error("OTP_SECRET is not configured");
  }

  return crypto
    .createHmac("sha256" , process.env.OTP_SECRET)
    .update(`${userId}:${purpose}:${code}`)
    .digest("hex");
}



function verifyOtpHash(code , userId , purpose , storedHash){
  if(!/^\d{6}$/.test(code)){
    return false;
  }

  const enteredHash = hashOtp(code , userId , purpose);

  if(!/^[a-f0-9]{64}$/i.test(storedHash)){
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(enteredHash,"hex"),
    Buffer.from(storedHash,"hex")
  );
}


module.exports = {generateOtp , hashOtp , verifyOtpHash};