import { Router } from 'express';
import { createProduct, getMyProducts, getProductById } from '../controllers/productController.js';
import { verifyProduct } from '../controllers/verificationController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { productUpload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.post('/', authenticateToken, productUpload, createProduct);
router.get('/my-products', authenticateToken, getMyProducts);
router.get('/verify/:productId', verifyProduct);
router.get('/:id', authenticateToken, getProductById);

export default router;
