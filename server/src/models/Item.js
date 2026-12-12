import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    totalQty: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'totalQty must be an integer',
      },
    },
    availableQty: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'availableQty must be an integer',
      },
    },
  },
  {
    timestamps: true,
  }
);

itemSchema.index({ owner: 1, createdAt: -1 });
itemSchema.index({ owner: 1, category: 1 });
itemSchema.index({ owner: 1, name: 1 });

export const Item = mongoose.models.Item || mongoose.model('Item', itemSchema);
