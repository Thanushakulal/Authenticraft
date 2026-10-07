import { Router } from 'express';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';
import {
  getPendingProducts,
  getAdminProductById,
  approveProduct,
  rejectProduct
} from '../controllers/adminController.js';

const router = Router();

// Protect all GI Admin routes: JWT Auth + Admin Role Authorization
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

router.get('/products/pending', getPendingProducts);
router.get('/products/:id', getAdminProductById);
router.patch('/products/:id/approve', approveProduct);
router.patch('/products/:id/reject', rejectProduct);

export default router;
