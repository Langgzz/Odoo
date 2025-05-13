# Part of Odoo. See LICENSE file for full copyright and licensing details.
# -*- coding: utf-8 -*-

import logging
from unittest.mock import patch
from odoo.tests import HttpCase, tagged
from odoo.addons.mail.tests.common import mail_new_test_user
from odoo.addons.sale_timesheet.controllers.portal import SaleTimesheetSaleCustomerPortal
from odoo import Command

_logger = logging.getLogger(__name__)


@tagged('-at_install', 'post_install')
class TestUi(HttpCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        service_category_id = cls.env['product.category'].create({
            'name': 'Services',
            'parent_id': cls.env.ref('product.product_category_1').id,
        }).id

        uom_hour_id = cls.env.ref('uom.product_uom_hour').id
        cls.prepaid_service_product = cls.env['product.product'].create({
            'name': 'Service Product (Prepaid Hours)',
            'categ_id': service_category_id,
            'type': 'service',
            'list_price': 250.00,
            'standard_price': 190.00,
            'uom_id': uom_hour_id,
            'uom_po_id': uom_hour_id,
            'service_policy': 'ordered_prepaid',
            'service_tracking': 'no',
        })

        # Enable the "Milestones" feature to be able to create milestones on this tour.
        cls.env['res.config.settings'] \
            .create({'group_project_milestone': True}) \
            .execute()

        admin = cls.env.ref('base.user_admin')
        admin.employee_id.hourly_cost = 75

    def test_ui(self):
        self.start_tour('/web', 'sale_timesheet_tour', login='admin', timeout=100)

    def test_portal_sale_order_timesheet_visibility(self):
        """
        Steps:
        1. Create a portal user.
        2. Create a service product configured to create a task with project.
        3. Create and confirm a sale order for the portal user.
        4. Ensure no timesheets visible initially.
        5. Create an employee linked to the portal user.
        6. Log a timesheet on the auto-created task.
        7. Verify that the timesheet is now visible in the portal values.
        """
        portal_user = mail_new_test_user(
            self.env, login='portal_project',
            name='Portal User', email='portal_user@example.com',
            groups='base.group_portal',
        )
        product = self.env['product.product'].create({
            'name': 'Service Product',
            'type': 'service',
            'service_tracking': 'task_in_project',
        })
        sale_order = self.env['sale.order'].create({
            'partner_id': portal_user.partner_id.id,
            'order_line': [(0, 0, {'product_id': product.id, 'product_uom_qty': 1})]
        })
        sale_order.action_confirm()
        so_line = sale_order.order_line[0]

        portal_controller = SaleTimesheetSaleCustomerPortal()
        qcontext = {}
        with patch('odoo.http.request.env', self.env):
            portal_controller._update_sale_order_portal_values(sale_order, qcontext)
        self.assertFalse(qcontext['timesheets'], "Expected no timesheets initially")
        employee = self.env['hr.employee'].create({
            'name': 'Portal Employee',
            'user_id': portal_user.id,
        })
        timesheet = self.env['account.analytic.line'].create({
            'name': 'Timesheet Entry',
            'employee_id': employee.id,
            'project_id': so_line.project_id.id,
            'task_id': so_line.task_id.id,
            'unit_amount': 2.0,
            'so_line': so_line.id,
        })
        qcontext = {}
        with patch('odoo.http.request.env', self.env):
            portal_controller._update_sale_order_portal_values(sale_order, qcontext)
        self.assertIn(timesheet, qcontext['timesheets'], "Expected the logged timesheet to be visible in portal")
