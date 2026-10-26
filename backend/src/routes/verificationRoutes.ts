import { Router } from 'express';
import { verifyProduct, analyzeProductImage } from '../controllers/verificationController.js';
import { buyerImageUpload } from '../middleware/uploadMiddleware.js';

const router = Router();

// GET /api/verification/:productId - Blockchain & DB verification
router.get('/:productId', verifyProduct);
router.get('/product/:productId', verifyProduct);

// POST /api/verification/analyze - AI Visual Verification
router.post('/analyze', buyerImageUpload, analyzeProductImage);
router.post('/:productId/analyze', buyerImageUpload, analyzeProductImage);

export default router;
