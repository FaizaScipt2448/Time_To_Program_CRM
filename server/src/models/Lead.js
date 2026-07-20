import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    company: { type: String, required: true },
    email: String,
    phone: { type: String, default: "" },
    status: { type: String, enum: ["New", "Qualified", "Proposal", "Won", "Lost"], default: "New" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    source: { type: String, enum: ["Cold Outreach", "Event", "Social", "Website", "Referral", "Other"], default: "Website" },
    value: { type: Number, default: 0 },
    nextFollowUp: Date,
    notes: String
  },
  { timestamps: true }
);

export default mongoose.model("Lead", leadSchema);
