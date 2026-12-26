const router = require("express").Router();
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const controller = require("../controllers/pricingController");
router.post("/preview", auth, roleCheck(["admin"]), controller.preview);
module.exports = router;
