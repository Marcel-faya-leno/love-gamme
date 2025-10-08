import db from "../config/db.js";
import { v4 as uuidv4 } from "uuid";

// Crée un partage unique
export const createShare = async (req, res) => {
  try {
    const userId = req.user.id;
    const { result_id } = req.body;

    const shareToken = uuidv4();

    const share = await db.query(
      `INSERT INTO shares (user_id, token, result_id)
       VALUES ($1, $2, $3) RETURNING *`,
      [userId, shareToken, result_id]
    );

    res.json({
      success: true,
      url: `http://localhost:3000/challenge/${shareToken}`,
      share: share.rows[0]
    });
  } catch (err) {
    console.error("❌ createShare:", err.message);
    res.status(500).json({ error: "Erreur création partage" });
  }
};

// Récupère un défi partagé par token
export const getChallenge = async (req, res) => {
  try {
    const { token } = req.params;

    const share = await db.query(
      `SELECT s.id, u.username, u.avatar, r.level, r.love_score, r.foot_score, r.affirmation
       FROM shares s
       JOIN users u ON s.user_id = u.id
       JOIN results r ON s.result_id = r.id
       WHERE s.token = $1`,
      [token]
    );

    if (!share.rows.length) return res.status(404).json({ error: "Défi introuvable" });

    res.json({
      message: "À TOI DE BATTRE MON RECORD DE LOVE GAME ULTIM 💖⚽",
      challenge: share.rows[0]
    });
  } catch (err) {
    console.error("❌ getChallenge:", err.message);
    res.status(500).json({ error: "Erreur récupération défi" });
  }
};
