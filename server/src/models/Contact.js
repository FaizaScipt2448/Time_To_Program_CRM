import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    title: { type: String, default: "" },
    company: { type: String, required: true },
    email: String,
    phone: { type: String, default: "" },
    tags: { type: [String], default: [] },
    favorite: { type: Boolean, default: false },
    notes: { type: String, default: "" }
  },
  { timestamps: true }
);

export default mongoose.model("Contact", contactSchema);
