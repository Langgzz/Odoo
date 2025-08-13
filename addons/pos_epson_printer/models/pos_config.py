# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import fields, models


class PosConfig(models.Model):
    _inherit = 'pos.config'

    # Epson ePoS Printer Configuration
    epson_printer_ip = fields.Char(string='Epson Printer IP', help="Local IP address of an Epson receipt printer.")

    # Epson Server Direct Print printer configuration
    use_epson_server_direct_print = fields.Boolean(
        string="Use Server Printer",
        help="Configure your printer to retrieve receipts from the server"
    )
    epson_server_direct_print_url = fields.Char(
        string="Epson Server Direct Print URL",
        help="This URL needs to be set in the printer's configuration to enable server printing.",
        readonly=True,
        store=False,
        default=lambda self: f"{self.get_base_url()}/pos_epson_printer/epson_server_direct_print/{self.id}/poll_server_print",
    )
