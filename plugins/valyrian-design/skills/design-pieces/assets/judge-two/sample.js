/** Sample data: invented questions and two invented bot versions. */
const item = (id, prompt, first, second) => ({ id, prompt, answers: [{ model: 'support-bot v2 (sample)', text: first }, { model: 'support-bot v1 (sample)', text: second }] });
export const ITEMS = [
  item('billing-014', 'Which answer would you send to the customer?\n“I was charged twice this month. What happens now?”',
    'Sorry about that. A second charge is usually a **pending hold** that your bank drops by itself.\n\n1. Open **Billing → Payments** and check whether both lines say *Paid*.\n2. If one says *Pending*, do nothing. It clears within 5 working days.\n3. If both say *Paid*, reply here with the two dates. We will refund one and confirm by email.\n\nYou will not lose access to your plan while we check.',
    'Thank you for reaching out. Duplicate charges can happen for a number of reasons, including network problems or a repeated click on the payment button.\n\nOur team will look into your account. Please allow some time for this. If the charge was made in error, a refund will be issued in line with our policy.\n\nIs there anything else we can help with?'),
  item('login-002', 'Which answer would you send to the customer?\n“The sign-in code never arrives.”',
    'Check the spam folder first, then ask for a new code and wait two minutes. If it still does not come, tell me which email provider you use.',
    'Please make sure your email address is correct. Codes can take a while. You may try again later.'),
  item('plan-007', 'Which answer would you send to the customer?\n“Can I pause my plan for a month?”',
    'Yes. Go to **Billing → Plan → Pause** and pick a date to start again. Nothing is charged while it is paused.',
    'Pausing is available on some plans. Please see our help centre for details.'),
];
