import express from "express";
import { loginTikTok, callbackTikTok } from "../controllers/authController.js";

const router = express.Router();

router.get("/tiktok", loginTikTok);
router.get("/tiktok/callback", callbackTikTok);

export default router;
