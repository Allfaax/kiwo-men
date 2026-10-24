const express =  require('express');

const validate = require('../middlewares/validate.middleware');
const {registerSchema , loginSchema} = require('../validators/auth.validator');
const {register , login , logout , getMe} = require('../controllers/auth.controller');
const {requireAuth , authorize} = require("../middlewares/auth.middleware")

const router = express.Router();

router.post("/register",validate(registerSchema),register);
router.post("/login",validate(loginSchema),login);
router.post("/logout",logout);
router.get("/me",requireAuth,getMe);

module.exports = router;