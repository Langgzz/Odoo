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
        self.receipt_jobs_queues = {}

    @http.route('/pos_epson_printer/epson_server_direct_print/<int:pos_config_id>/add_receipt_to_print_queue', auth="user", type='jsonrpc')
    def add_receipt_to_print_queue(self, pos_config_id, receipt_to_print):
        if not receipt_to_print:
            _logger.warning("No receipt provided for printing")
            return {'error': 'No receipt provided for printing'}
        _logger.critical("Here from pos config %s | with a receipt ready to put in queue!", pos_config_id)
        if not self.receipt_jobs_queues.get(pos_config_id):
            self.receipt_jobs_queues[pos_config_id] = queue.Queue(maxsize=50)
        #TODO: catch maxsize exception
        self.receipt_jobs_queues[pos_config_id].put(receipt_to_print)
        return {'status': 'success', 'message': f'Receipt added to print queue for POS config {pos_config_id}'}

    def _send_epson_response(self, receipt_to_print=None, content_length=0, status=200):
        """
        Send a formatted response as expected by the Epson Server Direct Print protocol.
        """
        headers = [
            ('Content-Type', 'text/xml; charset=utf-8'),
            ('Content-Length', content_length),
        ]
        return request.make_response(receipt_to_print, status=status, headers=headers)

    def _print_result_notify_pos(self, pos_config_id, print_result):
        """
        Notify the POS about the print job result via websocket.
        """
        pos_config = request.env['pos.config'].sudo().browse(int(pos_config_id))
        pos_config and pos_config.notify_epson_server_direct_print_result(print_result)
        _logger.critical("Notified POS %s  config id %s about print job result: %s", pos_config, int(pos_config_id), print_result)

    def _epson_print_status_response(self, printer_request_params, pos_config_id):
        """
        This method is called when the Epson printer sends a response after printing a receipt.
        It extracts the print result from the XML response and notifies the POS about the print job status.
        :param printer_request_params: The parameters received from the Epson printer.
        :param pos_config_id: The POS configuration ID to notify about the print job result.
        :return: A response to be sent back to the Epson printer.
        """
        # Extract print result from the received xml response
        root = ET.fromstring(printer_request_params['ResponseFile'])
        response_elem = root.find('.//{*}response')
        # If wrong receipt format / message is sent to the printer, response_elem will be None
        if response_elem is None:
            _logger.error("Epson responded to a bad receipt format %s", printer_request_params)
        else:
            reponse_attr = response_elem.attrib
            success_value = reponse_attr.get('success', False)
            # Printing failed
            if success_value != 'true':
                error_code = reponse_attr.get('code', 'Unknown code')
                error_message = EPSON_ERRORS.get(error_code, 'Unknown error')
                _logger.error("Epson server direct printer response indicates an error %s: %s", error_code, error_message)
                # here we don't know which POS config to notify, need to extract it from the request params
                self._print_result_notify_pos(pos_config_id, {'success': 'false', 'errorCode' : error_code})
            # Printing was successful
            else:
                _logger.critical("Epson server direct printer response indicates a successful print job")
                self._print_result_notify_pos(pos_config_id, {'success': 'true', 'errorCode' : None})

        return self._send_epson_response()

    def _respond_with_receipt_to_print(self, printer_request_params, pos_config_id):
        """
        This method is called when the Epson printer polls for print jobs.
        It checks if there are any print jobs in the queue and responds with the receipt to print.
        :param printer_request_params: The parameters received from the Epson printer.
        :param pos_config_id: The POS configuration ID to check for print jobs.
        :return: A response containing the receipt to print or an empty response if no jobs are available.
        """
        printer_name = printer_request_params.get('Name', 'Epson Server Direct Printer')
        #_logger.critical("Epson printer %s is polling for print jobs", printer_name)
        receipts_queue = self.receipt_jobs_queues.get(pos_config_id)
        if (receipts_queue and receipts_queue.empty()):
            _logger.debug("No jobs in queue, returning empty response")
            return self._send_epson_response()
        else:
            receipt_to_print = receipts_queue and receipts_queue.get() # DOES NOT BLOCK NEW REQUESTS!
            if not receipt_to_print:
                return self._send_epson_response()
            _logger.info("Printer %s found a receipt to print", printer_name)
            return self._send_epson_response(receipt_to_print, len(receipt_to_print))

    @http.route('/pos_epson_printer/epson_server_direct_print/<int:pos_config_id>/poll_server_print', auth="public", type='http', csrf=False)
    def poll_server_print(self, pos_config_id=0):
        """
        This controller is polled by the Epson printer to check for available print jobs
        It is also called by the printer to notify the print job completion status or printing errors
        Documentation: https://files.support.epson.com/pdf/pos/bulk/tm-int_sdp_um_e_reve.pdf
        Danger zone: this route is public and can be accessed by anyone with the URL.
        """
        request_params = request.params

        # 1. The route is called to notify the print job completion status ('ConnectionType': 'SetResponse')
        if request_params.get('ConnectionType') == "SetResponse" and "ResponseFile" in request_params:
            return self._epson_print_status_response(request_params, pos_config_id)
        # 2. The route is called when waiting for a printing job ('ConnectionType': 'GetRequest')
        elif request_params.get('ConnectionType') == "GetRequest":
            return self._respond_with_receipt_to_print(request_params, pos_config_id)
        # 3. The route is called with invalid data / accessed directly. Reject the request.
        else:
            _logger.critical("Epson direct print route called with invalid data: %s. Ignoring the request.", request_params)
        return self._send_epson_response()
