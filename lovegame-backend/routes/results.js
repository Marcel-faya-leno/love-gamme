import express from "express";
import { saveResult, getUserResults } from "../controllers/resultsController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Toutes les routes protégées par JWT
router.post("/", authMiddleware, saveResult);
router.get("/", authMiddleware, getUserResults);

export default router;
