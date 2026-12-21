import mongoose from "mongoose";

const endpointSchema = new mongoose.Schema(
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
        serviceId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            default: null,
        },
        method: {
            type: String,
            enum: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
            required: true,
            uppercase: true,
        },
        path: {
            type: String,
            required: [true, "Endpoint route path is required"],
            maxlength: 2048,
            validate: {
                validator: (path) =>
                    path.startsWith("/") && path === path.trim(),
                message: "Endpoint route path must start with / and contain no surrounding whitespace",
            },
        },
        sourceFile: {
            type: String,
            required: [true, "Endpoint source file is required"],
            trim: true,
            minlength: 1,
            maxlength: 1024,
        },
        lineNumber: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Line number must be an integer",
            },
        },
        hasTests: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

endpointSchema.index(
    { tenantId: 1, repoId: 1, method: 1, path: 1, sourceFile: 1 },
    { unique: true }
);
endpointSchema.index({ tenantId: 1, repoId: 1, serviceId: 1 });

const Endpoint = mongoose.model("Endpoint", endpointSchema);
export default Endpoint;
