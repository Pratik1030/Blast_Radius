import { Router } from "express";
import { register, login } from "../../controllers/auth/authController.js";
import validateRequest from "../../middleware/validateRequest.js";
import { registerSchema, loginSchema } from "../../validators/authValidators.js";
import authenticate from "../../middleware/authMiddleware.js";

const router = Router();

router.post("/register", validateRequest(registerSchema), register);
router.post("/login", validateRequest(loginSchema), login);
router.get("/me", authenticate, (req, res) => {
    res.status(200).json({
        success: true,
        data: {
            id: req.user.id,
            tenantId: req.user.tenantId,
            role: req.user.role,
        },
        error: null,
    });
});

export default router;
