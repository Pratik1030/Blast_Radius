import { registerUser, loginUser } from "../../services/auth/authService.js";

export const register = async (req, res) => {
    const result = await registerUser(req.body);

    res.status(201).json({
        success: true,
        data: result,
        error: null,
    });
};

export const login = async (req, res) => {
    const result = await loginUser(req.body);

    res.status(200).json({
        success: true,
        data: result,
        error: null,
    });
};