import {
  createItemSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from '../validators/itemValidator.js';
import { createItem, deleteItem, listItems, updateItem } from '../services/itemService.js';

export async function list(req, res) {
  const query = listItemsQuerySchema.parse(req.query);
  const result = await listItems(req.user.id, query);
  res.status(200).json(result);
}

export async function create(req, res) {
  const input = createItemSchema.parse(req.body ?? {});
  const item = await createItem(req.user.id, input);
  res.status(201).json({ item });
}

export async function update(req, res) {
  const input = updateItemSchema.parse(req.body ?? {});
  const item = await updateItem(req.user.id, req.params.id, input);
  res.status(200).json({ item });
}

export async function remove(req, res) {
  await deleteItem(req.user.id, req.params.id);
  res.status(200).json({ message: 'Item deleted' });
}
