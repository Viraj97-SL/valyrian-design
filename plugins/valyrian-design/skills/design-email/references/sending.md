# Headers, replies and leaving a list

The skill never sends anything. Each build writes `headers.txt`: give these to your own mail service.

## Reply address

Every template has a `replyTo` that a person reads, and says so in the email. A no-reply address fails the check.

## Unsubscribe headers

A marketing email (`kind: 'marketing'`: the invitation and the newsletter) gets two headers:

```text
List-Unsubscribe: <https://your.host/unsubscribe?token=...>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
```

The first gives the mail program an address so that it can offer its own unsubscribe control. The second says that one `POST` request to that address is enough, with no page to fill in. These come from RFC 2369 and RFC 8058. Neither document could be opened from the machine that wrote this, so read them before you rely on the detail.

What your server must do:

- accept the `POST` without a sign-in and without a second question;
- use a token for each reader that cannot be guessed;
- change nothing on a `GET`, because scanners follow links. Show a page with a button;
- sign both headers with DKIM, through your mail service.

Keep the visible link in the email as well. Mail services and the law in your country may ask for more: check both.

## Service mail

A sign-in code, password notice, receipt, order, booking or delay is not a list. These have no unsubscribe header, and the checker fails one that does. Do not add offers to them: that can turn them into marketing under some laws.

## Codes and passwords

- Never send a password.
- A code works once and expires soon. The template says ten minutes: make your server agree.
- The code is in the subject so that it can be read from a notification. If your readers share screens, leave it out.
