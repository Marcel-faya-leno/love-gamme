import db from "../config/db.js";

// Sauvegarde un résultat
export const saveResult = async (req, res) => {
  try {
    const userId = req.user.id; // récupéré via authMiddleware
    const { level, love_score, foot_score, affirmation } = req.body;

    const result = await db.query(
      `INSERT INTO results (user_id, level, love_score, foot_score, affirmation)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, level, love_score, foot_score, affirmation]
    );

    res.json({ success: true, result: result.rows[0] });
  } catch (err) {
    console.error("❌ saveResult:", err.message);
    res.status(500).json({ error: "Erreur enregistrement résultat" });
  }
};

// Récupère tous les résultats d’un utilisateur
export const getUserResults = async (req, res) => {
  try {
    const userId = req.user.id;

    const results = await db.query(
      `SELECT * FROM results WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );

    res.json({ success: true, results: results.rows });
  } catch (err) {
    console.error("❌ getUserResults:", err.message);
    res.status(500).json({ error: "Erreur récupération résultats" });
  }
};
