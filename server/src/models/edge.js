import mongoose from "mongoose";

const callSiteSchema = new mongoose.Schema(
    {
        sourceFile: {
            type: String,
            trim: true,
            maxlength: 1024,
        },
        lineNumber: {
            type: Number,
            min: 1,
            validate: {
                validator: (value) => value == null || Number.isInteger(value),
                message: "Call-site line number must be an integer",
            },
        },
        method: {
            type: String,
            trim: true,
            maxlength: 16,
            uppercase: true,
        },
        path: {
            type: String,
            trim: true,
            maxlength: 2048,
        },
        label: {
            type: String,
            trim: true,
            maxlength: 300,
        },
    },
    { _id: false }
);

const edgeSchema = new mongoose.Schema(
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
        consumerServiceId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true,
        },
        providerServiceId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true,
        },
        type: {
            type: String,
            enum: ["http", "import", "event", "database", "unknown"],
            default: "unknown",
        },
        callSite: {
            type: callSiteSchema,
            default: undefined,
        },
    },
    { timestamps: true }
);

edgeSchema.pre("validate", function () {
    if (
        this.consumerServiceId &&
        this.providerServiceId &&
        this.consumerServiceId.toString() === this.providerServiceId.toString()
    ) {
        this.invalidate(
            "providerServiceId",
            "A service dependency cannot reference the same service as consumer and provider"
        );
    }
});

edgeSchema.index(
    {
        tenantId: 1,
        repoId: 1,
        consumerServiceId: 1,
        providerServiceId: 1,
    },
    { unique: true }
);
edgeSchema.index({ tenantId: 1, repoId: 1, providerServiceId: 1 });

const Edge = mongoose.model("Edge", edgeSchema);
export default Edge;
