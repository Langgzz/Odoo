# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, api, models, fields


#TODO move HrVersion + Select Employees wizard or widget
class HrVersion(models.Model):
    _name='hr.version'
    _inherit='hr.version'

    ruleset_id = fields.Many2one("hr.attendance.overtime.ruleset")

class HrAttendanceOvertimeRuleset(models.Model):
    _name = 'hr.attendance.overtime.ruleset'
    _description = "Overtime Ruleset"

    name = fields.Char()
    rule_ids = fields.One2many('hr.attendance.overtime.rule', 'ruleset_id')
    version_ids = fields.One2many('hr.version', 'ruleset_id')
