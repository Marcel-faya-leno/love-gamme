import jwt from "jsonwebtoken";

export const authMiddleware = (req, res, next) => {
  try {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: "Non authentifié" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // On stocke l’ID utilisateur dans req.user
    next();
  } catch (err) {
    console.error("❌ Erreur authMiddleware:", err.message);
    res.status(401).json({ error: "Token invalide ou expiré" });
  }
};
