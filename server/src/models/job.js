import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
    {
        tenantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Tenant",
            required: true,
        },
        repoId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Repo",
            required: true,
        },
        type: {
            type: String,
            enum: ["ingestion", "analysis"],
            required: true,
        },
        status: {
            type: String,
            enum: ["queued", "running", "completed", "failed", "cancelled"],
            default: "queued",
            required: true,
        },
        ref: {
            type: String,
            trim: true,
            maxlength: 255,
        },
        commitSha: {
            type: String,
            trim: true,
            match: [/^(?:[a-f0-9]{7,64})?$/i, "Commit SHA must be hexadecimal"],
        },
        attempt: {
            type: Number,
            min: 0,
            default: 0,
        },
        progress: {
            type: Number,
            min: 0,
            max: 100,
            default: 0,
        },
        startedAt: {
            type: Date,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
        error: {
            type: String,
            trim: true,
            maxlength: 2000,
        },
        impactAnalysis: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
    },
    { timestamps: true }
);

jobSchema.index({ tenantId: 1, repoId: 1, createdAt: -1 });
jobSchema.index({ status: 1, createdAt: 1 });
jobSchema.index({ tenantId: 1, status: 1, createdAt: 1 });

const Job = mongoose.model("Job", jobSchema);
export default Job;
