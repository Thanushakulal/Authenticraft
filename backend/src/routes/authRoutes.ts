import { Router } from 'express';
import { registerArtisan, loginArtisan, getCurrentUser } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', registerArtisan);
router.post('/login', loginArtisan);
router.get('/me', authenticateToken, getCurrentUser);

export default router;
