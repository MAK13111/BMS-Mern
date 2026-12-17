import createInventoryRouter from './inventory.routes.js';
import inventoryService, { createInventoryService, formatBarcode } from './inventory.service.js';

export { createInventoryRouter, createInventoryService, formatBarcode, inventoryService };
export default createInventoryRouter;
