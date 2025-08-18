from markupsafe import Markup, escape

from odoo import models, SUPERUSER_ID, _


class SurveyUser_Input(models.Model):
    _inherit = 'survey.user_input'

    def _mark_done(self):
        ''' Check if we need to create a lead on answer submission, except for live sessions.

            (Note: This method is called when a response has been submitted to a survey.
            In this case, the filter enables to keep, before the verification, the user
            inputs that could create leads depending on the type of survey carried out.

            Yet, this method is NOT called when a real live/custom session ends (a live session
            survey can be shared without necessarily being live). In this case, please refer
            to the action_end_session function in survey.survey of this module.)
        '''
        super()._mark_done()

        # Generate lead
        user_inputs = self.filtered(lambda user_input:
            user_input.survey_id.survey_type in ['survey', 'live_session', 'custom']
        )
        user_inputs._create_leads_if_generative_answers()

    def _create_leads_if_generative_answers(self):
        ''' This method filters the user inputs in self to only keep those that create a lead.
            After a step of data preparation, create related leads in batch. '''
        user_inputs_generating_leads = self.filtered(lambda user_input:
            any(answer.generate_lead for answer in user_input.user_input_line_ids.suggested_answer_id))
        user_inputs_grouped_by_survey = user_inputs_generating_leads.grouped('survey_id')
        lead_create_vals = []
        for survey_id, user_input_ids in user_inputs_grouped_by_survey.items():
            survey_lead_values = self._prepare_common_survey_lead_values(survey_id)
            for user_input_id in user_input_ids:
                lead_create_vals.append(user_input_id._prepare_user_input_lead_values() | survey_lead_values)
        # This if statement could be useless, but it prevents unnecessary
        # queries to the db if no lead needs to be created.
        if lead_create_vals:
            self.env['crm.lead'].with_user(SUPERUSER_ID).create(lead_create_vals)

    def _prepare_common_survey_lead_values(self, survey_id):
        return {
            'medium_id': self.env['utm.medium']._fetch_or_create_utm_medium('Survey').id,
            'source_id': self.env['utm.mixin']._find_or_create_record('utm.source', survey_id.title).id,
            'origin_survey_id': survey_id.id,
            'type': 'opportunity',
        }

    def _prepare_user_input_lead_values(self):
        ''' This method prepares the user values dictionary for creating the lead '''
        self.ensure_one()
        lead_values_retrieved = self._prepare_lead_values_from_user_input_lines()

        # Check if the survey responsible is from, at least, a sales team.
        # The .sudo() is useful in cases where a live session is ended by someone who does not have access to leads.
        # In other cases, .super() already uses .sudo() on responses.
        lead_responsible = self.survey_id.user_id if self.survey_id.user_id.sudo().crm_team_ids else self.env['res.users']

        # Get the username (or the email if the user was imported from a spreadsheet)
        username = participant_name = self.partner_id.name or self.partner_id.email
        if not username:  # Public user
            participant_name = lead_values_retrieved['user_nickname'] or lead_values_retrieved['public_user_mail'] or _('New')
        lead_contact_name = username or lead_values_retrieved['user_nickname']
        lead_title = _('%(participant_name)s %(category_name)s results',
                       participant_name=participant_name, category_name=_('live session') if self.is_session_answer else _('survey'))

        lead_values = {
            'contact_name': lead_contact_name,
            'description': lead_values_retrieved['description'],
            'name': lead_title,
            'user_id': lead_responsible.id,
        }

        # Associate lead to the existing partner when known. Either because the person is connected
        # or because they received the survey with a unique token (by email for example).
        if self.partner_id:
            lead_values['partner_id'] = self.partner_id.id
        elif lead_values_retrieved['public_user_mail']:  # Save email field answer otherwise
            lead_values['email_from'] = lead_values_retrieved['public_user_mail']

        return lead_values

    def _prepare_lead_values_from_user_input_lines(self):
        ''' This prepares dict-formatted lead values from user input lines. It formats
            lead description and get user's nickname and his email, if they're provided.
            To write the description (notes in CRM) in HTML format, there are 5 cases:
                - Suggested answers question: <li>Question — Answer 1, Answer 3</li>
                - Matrix question:  <li>
                                        Question
                                        <br>&esmp;Line label 1 — Answer 1
                                        <br>&esmp;Line label 1 — Answer 3
                                        <br>&esmp;Line label 4 — Answer 2
                                    </li>
                - Long text question:   <li>
                                            Question
                                            <br>&esmp;Text line 1
                                            <br>&esmp;Text line 2
                                            <br>&esmp;Text line 3
                                        </li>
                - Other types: <li>Question — Answer</li>
                - Skipped question: <li>Question — <i>Skipped</i></li>

            Note: '<br/>&emsp;' is used to get a line break with indentation.
        '''
        self.ensure_one()

        answers_grouped_by_question = self.user_input_line_ids.grouped('question_id')
        html_input_lines = []
        user_nickname = public_user_mail = ''
        for question_id, input_lines in answers_grouped_by_question.items():
            answers, last_row_id = [], ''
            # When no response is given, an input line is still created with the skipped field set to True.
            # However, if there is a comment (option for suggested answers question), another input line is
            # created with the comment (and skipped set to False).
            # In summary, the next array is empty when no response and no comment are left.
            input_lines_not_skipped = input_lines.filtered(lambda line: not line.skipped)
            if len(input_lines_not_skipped) == 0:
                answers = [Markup('<i> — %s </i>' % _('Skipped'))]
            for input_line_index, input_line in enumerate(input_lines_not_skipped):
                # Check if the question has a nickname recorded or an email answer
                if question_id.question_type == 'char_box':
                    if not user_nickname and question_id.save_as_nickname:
                        user_nickname = input_line._get_answer_value()
                    if not public_user_mail and question_id.validation_email:
                        public_user_mail = input_line._get_answer_value()

                # Write description line according to the patterns explained above.
                # We usually write the question first, then the answer; but if we have several answers
                # for the same question, we continue the editing we have already started.
                # Note: Markup ensures the validity of HTML and we escape responses and labels that could
                # be a source of injection.
                if question_id.question_type == 'text_box':
                    answers = [Markup('<br/>&emsp;%s' % escape(input_line._get_answer_value()).replace('\n', Markup('<br/>&emsp;')))]
                elif question_id.question_type == 'matrix':
                    row_id = input_line.matrix_row_id
                    if row_id.display_name:
                        col_value = input_line.suggested_answer_id.display_name
                        if last_row_id != row_id:
                            last_row_id = row_id
                            answers = [Markup('<br/>&emsp;%s — %s' % (escape(row_id.display_name), escape(col_value)))]
                        else:  # For multiple suggested answers
                            answers.append(Markup(', %s' % escape(col_value)))
                    else:  # Comment field
                        comment_answer = input_line._get_answer_value()
                        answers.append(Markup('<br/>&emsp;<i><b>%s</b></i> — %s' % (_('Comment'), escape(comment_answer).replace('\n', Markup('<br/>&emsp;')))))
                else:
                    answer = escape(str(input_line._get_answer_value())).replace('\n', Markup('<br/>&emsp;'))
                    if question_id.question_type in ['simple_choice', 'multiple_choice'] and input_line.answer_type == 'char_box':  # Comment case
                        answers.append(Markup('<br/>&emsp;<i><b>%s</b></i> — %s' % (_('Comment'), answer)))
                    else:  # Normal case
                        # For picture answers without label, we use the filename by the way
                        if input_line.suggested_answer_id and not input_line._get_answer_value():
                            answer = escape(input_line.suggested_answer_id.value_image_filename or '')
                        answers.append(Markup('%s%s' % (' — ' if input_line_index == 0 else ', ', answer)))  # The "else" is useful for multiple suggested answers

            html_input_lines.append(Markup('<li>%s%s</li>' % (escape(question_id.title), ''.join(answers))))

        description = Markup('<div>%s:</div><ul>%s</ul>' % (_('Answers'), ''.join(html_input_lines)))
        return {
            'description': description,
            'user_nickname': user_nickname,
            'public_user_mail': public_user_mail,
        }
