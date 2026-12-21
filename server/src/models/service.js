import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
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
        key: {
            type: String,
            required: [true, "Service key is required"],
            trim: true,
            minlength: 1,
            maxlength: 500,
        },
        name: {
            type: String,
            required: [true, "Service name is required"],
            trim: true,
            minlength: 1,
            maxlength: 200,
        },
        type: {
            type: String,
            enum: ["frontend", "backend", "worker", "api", "database", "library", "unknown"],
            default: "unknown",
        },
        rootPath: {
            type: String,
            trim: true,
            maxlength: 1024,
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
    },
    { timestamps: true }
);

serviceSchema.index({ tenantId: 1, repoId: 1, key: 1 }, { unique: true });
serviceSchema.index({ tenantId: 1, repoId: 1, status: 1 });

const Service = mongoose.model("Service", serviceSchema);
export default Service;
