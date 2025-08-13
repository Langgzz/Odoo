import queue
import logging
import xml.etree.ElementTree as ET

from odoo import http
from odoo.http import request

_logger = logging.getLogger(__name__)

EPSON_ERRORS = {
    'EPTR_AUTOMATICAL': 'Continuous printing of high-density printing caused a printing error',
    'EPTR_COVER_OPEN': 'Printer cover is open, please close it before printing',
    'EPTR_CUTTER': 'The cutter has a foreign matter, please check the cutter mechanism',
    'EPTR_MECHANICAL': 'Mechanical error, please check the printer',
    'EPTR_REC_EMPTY': 'The paper is empty, please load paper into the printer',
    'EPTR_UNRECOVERABLE': 'Low voltage unrecoverable error occured, please check the printer',
    'EX_BADPORT': 'The device is not connected, please check the printer power / connection',
    'EX_TIMEOUT': 'Timeout occured, please try again',
}

class ServerPrintController(http.Controller):
    def __init__(self):
        super().__init__()
        self.receipt_jobs_queue = queue.Queue(maxsize=50)

    @http.route('/pos_epson_printer/epson_server_direct_print/<int:pos_config_id>/add_receipt_to_print_queue', auth="user", type='jsonrpc')
    def add_receipt_to_print_queue(self, pos_config_id, receipt_to_print):
        if not receipt_to_print:
            _logger.warning("No receipt provided for printing")
            return {'error': 'No receipt provided for printing'}
        _logger.critical("Here from pos config %s | with a receipt ready to put in queue!")
        self.receipt_jobs_queue.put(receipt_to_print)
        return {'status': 'success', 'message': 'Receipt added to print queue'}

    def send_epson_response(self, receipt_to_print=None, content_length=0, status=200):
        """
        Send a formatted response as expected by the Epson Server Direct Print protocol.
        """
        headers = [
            ('Content-Type', 'text/xml; charset=utf-8'),
            ('Content-Length', content_length),
        ]
        return request.make_response(receipt_to_print, status=status, headers=headers)

    def print_result_notify_pos(self, message):
        """
        Notify the POS about the print job result via websocket.
        """
        request.env['bus.bus']._sendone("EPSON SERVER DIRECT PRINT", 'EPSON SERVER DIRECT PRINT', message)
        _logger.critical("Notified POS about print job result: %s", message)

    @http.route('/pos_epson_printer/epson_server_direct_print/<int:pos_config_id>/poll_server_print', auth="public", type='http', csrf=False)
    def poll_server_print(self, pos_config_id=0):
        """
        This route will be polled by the Epson printer to check for available print jobs
        It is also used to notify the print job completion status or printing errors
        Documentation: https://files.support.epson.com/pdf/pos/bulk/tm-int_sdp_um_e_reve.pdf
        Danger zone: this route is public and can be accessed by anyone with the URL.
        """
        request_params = request.params

        # 1. The route is called to notify the print job completion status ('ConnectionType': 'SetResponse')
        if request_params.get('ConnectionType') == "SetResponse" and "ResponseFile" in request_params:
            # Extract print result from the received xml response
            root = ET.fromstring(request_params['ResponseFile'])
            response_elem = root.find('.//{*}response')
            _logger.critical("Response elem: %s", response_elem)
            if response_elem.attrib:
                reponse_attr = response_elem.attrib
                success_value = reponse_attr.get('success', False)
                # Printing failed
                if success_value != 'true':
                    error_code = reponse_attr.get('code', 'Unknown code')
                    error_message = EPSON_ERRORS.get(error_code, 'Unknown error')
                    _logger.error("Epson server direct printer response indicates an error %s: %s", error_code, error_message)
                    self.print_result_notify_pos({'status': 'error', 'message': error_message})
                # Printing was successful
                else:
                    _logger.critical("Epson server direct printer response indicates a successful print job")
                    self.print_result_notify_pos({'status': 'success', 'message': 'Print job completed successfully'})
            return self.send_epson_response()
        # 2. The route is called when waiting for a printing job ('ConnectionType': 'GetRequest')
        elif request_params.get('ConnectionType') == "GetRequest":
            printer_name = request_params.get('Name', 'Epson Server Direct Printer')
            _logger.critical("Epson printer %s is polling for print jobs", printer_name)
            if (self.receipt_jobs_queue.empty()):
                _logger.critical("No jobs in queue, returning empty response")
                return self.send_epson_response()
            else:
                receipt_to_print = self.receipt_jobs_queue.get() # DOES NOT BLOCK NEW REQUESTS!
                _logger.critical("Printer %s found a receipt to print", printer_name)
                return self.send_epson_response(receipt_to_print, len(receipt_to_print))
        # 3. The route is called with invalid data / accessed directly. Reject the request.
        else:
            _logger.critical("Epson direct print route called with invalid data: %s. Ignoring the request.", request_params)
        return self.send_epson_response(status=401)
