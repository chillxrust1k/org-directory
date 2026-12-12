const express = require('express');
const router = express.Router();
const controller = require('../controllers/organizationController');
const { checkId } = require('../middleware/validate');

router.get('/', controller.list);
router.get('/stats', controller.stats);
router.get('/report', controller.report);
router.get('/:id', checkId, controller.getOne);
router.post('/', controller.create);
router.put('/:id', checkId, controller.update);
router.patch('/:id/rename', checkId, controller.rename);
router.delete('/:id', checkId, controller.remove);

module.exports = router;
