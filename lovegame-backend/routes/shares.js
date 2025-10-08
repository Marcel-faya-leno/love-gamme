import express from "express";
import { createShare, getChallenge } from "../controllers/sharesController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

// Création d’un partage → nécessite être connecté
router.post("/", authMiddleware, createShare);

// Récupération d’un défi partagé → public
router.get("/:token", getChallenge);

export default router;
