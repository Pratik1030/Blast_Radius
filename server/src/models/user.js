import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "User name is required"],
        trim: true,
        minlength: [3, "User name must be at least 3 characters long"],
        maxlength: [100, "User name cannot exceed 100 characters"]
    },
    email: {
        type: String,
        required: [true, "User email is required"],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Please enter a valid email"]
    },
    passwordHash: {
        type: String,
        required: [true, "User password is required"],
        select: false // Do not return password hash by default
    },

    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tenant",
        required: true,
        index: true,
    },

    role: {
        type: String,
        enum: ["owner", "admin", "member"],
        default: "member",
    },
},
    {
        timestamps: true,
        toJSON: {
            transform: (doc, ret) => {
                delete ret.passwordHash; // Remove passwordHash from the returned object
                delete ret.__v; // Remove __v from the returned object
                return ret;
            },
        },
    },
);
const User = mongoose.model("User", userSchema);
export default User;