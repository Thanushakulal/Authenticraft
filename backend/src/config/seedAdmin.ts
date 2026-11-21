import bcrypt from 'bcryptjs';
import { Artisan } from '../models/Artisan.js';
import { Product } from '../models/Product.js';
import mongoose from 'mongoose';

export const seedAdminUser = async (): Promise<void> => {
  try {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@authenticraft.org').toLowerCase().trim();
    let adminUser = await Artisan.findOne({ email: adminEmail });

    if (!adminUser) {
      const plainPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(plainPassword, salt);

      adminUser = new Artisan({
        _id: new mongoose.Types.ObjectId('68f1807d92f9b1c70e2815a0'),
        fullName: 'GI Authority Chief Inspector',
        email: adminEmail,
        phone: '+91 99999 99999',
        passwordHash,
        preferredLanguage: 'English',
        role: 'admin',
        isApproved: true
      });

      await adminUser.save();
      console.log(`✅ [Seed] Primary GI Admin account initialized: ${adminEmail}`);
    }

    // Seed Additional/Secondary GI Admin account
    const secondaryAdminEmail = (process.env.SECONDARY_ADMIN_EMAIL || 'admin2@authenticraft.org').toLowerCase().trim();
    let secondaryAdminUser = await Artisan.findOne({ email: secondaryAdminEmail });

    if (!secondaryAdminUser) {
      const plainSecondaryPassword = process.env.SECONDARY_ADMIN_PASSWORD || 'Admin2@123456';
      const secondarySalt = await bcrypt.genSalt(10);
      const secondaryPasswordHash = await bcrypt.hash(plainSecondaryPassword, secondarySalt);

      secondaryAdminUser = new Artisan({
        fullName: process.env.SECONDARY_ADMIN_NAME || 'GI Authority Deputy Inspector',
        email: secondaryAdminEmail,
        phone: process.env.SECONDARY_ADMIN_PHONE || '+91 99999 88888',
        passwordHash: secondaryPasswordHash,
        preferredLanguage: 'English',
        role: 'admin',
        isApproved: true
      });

      await secondaryAdminUser.save();
      console.log(`✅ [Seed] Secondary GI Admin account initialized: ${secondaryAdminEmail}`);
    }

    // Seed test product 68f1807d92f9b1c70e2815a1 if missing in current DB instance
    const prodId = '68f1807d92f9b1c70e2815a1';
    const existingProd = await Product.findById(prodId);

    if (!existingProd) {
      const demoProd = new Product({
        _id: new mongoose.Types.ObjectId(prodId),
        artisanId: adminUser ? adminUser._id : (secondaryAdminUser ? secondaryAdminUser._id : new mongoose.Types.ObjectId('68f1807d92f9b1c70e2815a0')),
        productName: 'Channapatna Royal Lacware Rocking Horse',
        giCategory: 'Wooden Toys & Craft',
        placeOfOrigin: 'Channapatna, Karnataka',
        creationDate: new Date('2026-10-07'),
        description: 'Handcrafted non-toxic lacquer finished wooden rocking horse made from Wrightia tinctoria (Aale mara) wood with natural vegetable dyes.',
        images: [
          { viewType: 'front', url: '/uploads/products/product_1791221153718-697317667_front.jpeg', originalName: 'front.jpeg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/products/product_1791221153720-194731740_back.jpeg', originalName: 'back.jpeg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/products/product_1791221153721-916325857_side.jpeg', originalName: 'side.jpeg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/products/product_1791221153727-558283250_detail.jpeg', originalName: 'detail.jpeg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'registered',
        blockchainProductHash: '0xb8700adc14cb670bd08ad4df3d2200a8997937700dcafcf0403d55af4331b54b',
        blockchainTransactionHash: '0xac6e00dc55c6adcd1b22033bdc1dd03c8f496360cf10f789630fa57eb626c23d',
        blockchainContractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C',
        blockchainBlockNumber: 11861708,
        blockchainRegisteredAt: new Date('2026-10-07T08:12:14.000Z')
      });
      await demoProd.save();
      console.log(`✅ [Seed] Registered test product ${prodId} seeded successfully into DB.`);
    }
  } catch (error) {
    console.error('❌ [Seed] Error initializing GI Admin account or demo product:', error);
  }
};
