import { Router } from 'express';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';
import {
  getAdminProducts,
  getPendingProducts,
  getAdminProductById,
  approveProduct,
  rejectProduct,
  requestProductCorrection,
  reanalyzeProduct,
  reconcileBlockchainStatus,
  retryBlockchainRegistration
} from '../controllers/adminController.js';

const router = Router();

// Protect all GI Admin routes: JWT Auth + Admin Role Authorization
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

router.get('/products', getAdminProducts);
router.get('/products/pending', getPendingProducts);
router.get('/products/:id', getAdminProductById);
router.patch('/products/:id/approve', approveProduct);
router.patch('/products/:id/reject', rejectProduct);
router.patch('/products/:id/request-correction', requestProductCorrection);
router.post('/products/:id/reanalyze', reanalyzeProduct);
router.post('/products/:id/reconcile-blockchain', reconcileBlockchainStatus);
router.post('/products/:id/retry-blockchain', retryBlockchainRegistration);

export default router;
