import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true,"Tenant name is required"],
            trim: true,
            minlength: [3,"Tenant name must be at least 3 characters long"],
            maxlength: 100,
        },

        slug: {
            type: String,
            required: [true,"Tenant slug is required"],
            trim: true,
            lowercase: true,
            unique: true,
            minlength: 2,
            maxlength: 100,
            match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/,"Tenant slug must be a valid slug (lowercase letters, numbers, and hyphens only)"],
        },

        status: {
            type: String,
            enum: ["active","suspended"],
            default: "active",
        },

    },

        {
            timestamps: true,
        }
);

const Tenant = mongoose.model("Tenant", tenantSchema);
export default Tenant;