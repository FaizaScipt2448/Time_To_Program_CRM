import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

function sign(user) {
  return jwt.sign({ id: user._id?.toString() || "demo", email: user.email, name: user.name }, process.env.JWT_SECRET || "dev-secret", { expiresIn: "7d" });
}

function publicUser(user) {
  return { id: user._id?.toString() || "demo", name: user.name, email: user.email, company: user.company || "", avatar: user.avatar || "" };
}

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: "Name, email and password are required" });
  if (mongoose.connection.readyState !== 1) {
    const user = { name, email, company: "", avatar: "" };
    return res.status(201).json({ token: "demo-token", user: publicUser(user) });
  }
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ message: "Email already exists" });
  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hash });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (mongoose.connection.readyState !== 1 && email === "alex@timetoprogram.com" && password === "password123") {
    const user = { name: "Alex", email, company: "", avatar: "" };
    return res.json({ token: "demo-token", user: publicUser(user) });
  }
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ message: "Invalid credentials" });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ message: "Invalid credentials" });
  res.json({ token: sign(user), user: publicUser(user) });
});

router.get("/me", requireAuth, async (req, res) => {
  if (req.user.id === "demo") return res.json({ user: req.user });
  const user = await User.findById(req.user.id);
  res.json({ user: publicUser(user) });
});

router.patch("/me", requireAuth, async (req, res) => {
  const { name, company, avatar } = req.body || {};
  if (req.user.id === "demo") {
    return res.json({ user: { ...req.user, name: name ?? req.user.name, company: company ?? "", avatar: avatar ?? "" } });
  }
  const update = {};
  if (name !== undefined) update.name = name;
  if (company !== undefined) update.company = company;
  if (avatar !== undefined) update.avatar = avatar;
  const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true });
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ user: publicUser(user) });
});

router.post("/change-password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: "New password must be at least 6 characters" });
  if (req.user.id === "demo") return res.json({ message: "Password updated" });

  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  const valid = await bcrypt.compare(currentPassword || "", user.password);
  if (!valid) return res.status(401).json({ message: "Current password is incorrect" });

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: "Password updated" });
});

export default router;
