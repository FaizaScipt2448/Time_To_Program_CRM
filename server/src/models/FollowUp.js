import mongoose from "mongoose";

const followUpSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    relatedTo: { type: String, default: "" },
    dueDate: Date,
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: ["Pending", "In Progress", "Completed"], default: "Pending" }
  },
  { timestamps: true }
);

export default mongoose.model("FollowUp", followUpSchema);
