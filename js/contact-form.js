/* ============================================================
   AURA SPORTS GROUP — Contact form (contact.html)
   ------------------------------------------------------------
   Sends what a visitor writes to the agency's CRM, where it shows
   on the Home page under "Website inquiries". The address is the
   form's data-endpoint. The CRM takes entries from aurasmg.com only
   (WEBSITE_ORIGINS there), checks them again, and answers in JSON:
   { ok: true } or { ok: false, error, fields: { email: "…" } }.

   The names sent below, and the values of the "I am a…" list, are
   what the CRM expects: change them there first
   (app/.server/services/inquiries.ts, INQUIRY_TYPES).
   ============================================================ */
(function () {
  "use strict";

  var form = document.getElementById("contactForm");
  var button = document.getElementById("formSubmit");
  var note = document.getElementById("formNote");
  var thanks = document.getElementById("formThanks");
  if (!form) return;

  var COULD_NOT_SEND = "We couldn't send your message just now. Please try again in a few minutes.";
  var TIMEOUT_MS = 20000;

  function value(name) {
    return form.elements[name].value.trim();
  }

  function entry() {
    return {
      name: value("name"),
      email: value("email"),
      phone: value("phone"),
      inquiryType: value("inquiryType"),
      team: value("team"),
      position: value("position"),
      message: value("message"),
      wantsPassword: form.elements.wantsPassword.checked,
      // Two signs of a program rather than a person. The "topic" field is hidden, so only a
      // program fills it in, and nobody sends the form a second after the page opens.
      topic: value("topic"),
      elapsedMs: Math.round(performance.now())
    };
  }

  /* ---------- Messages ---------- */

  function showNote(text) {
    note.textContent = text;
    note.hidden = !text;
  }

  /* Puts each message under its field and takes the visitor to the first one. */
  function showErrors(errors) {
    var first = null;
    form.querySelectorAll("[data-error-for]").forEach(function (el) {
      var name = el.getAttribute("data-error-for");
      var text = errors[name] || "";
      var field = form.elements[name];
      el.textContent = text;
      el.hidden = !text;
      if (text) {
        field.setAttribute("aria-invalid", "true");
        first = first || field;
      } else {
        field.removeAttribute("aria-invalid");
      }
    });
    if (first) first.focus();
    return !!first;
  }

  function problems(data) {
    var errors = {};
    if (!data.name) errors.name = "Please enter your name.";
    if (!data.email) errors.email = "Please enter your email address.";
    else if (!form.elements.email.validity.valid) errors.email = "Please check your email address.";
    if (!data.inquiryType) errors.inquiryType = "Please choose one.";
    return errors;
  }

  // A corrected field loses its message as soon as it changes.
  form.addEventListener("input", function (e) {
    var el = e.target.name && form.querySelector('[data-error-for="' + e.target.name + '"]');
    if (el && !el.hidden) {
      el.hidden = true;
      e.target.removeAttribute("aria-invalid");
    }
  });

  /* ---------- Sending ---------- */

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (button.disabled) return;
    showNote("");
    var data = entry();
    if (showErrors(problems(data))) return;

    button.disabled = true;
    button.textContent = "Sending…";
    var abort = new AbortController();
    var timer = setTimeout(function () { abort.abort(); }, TIMEOUT_MS);

    fetch(form.getAttribute("data-endpoint"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify(data),
      signal: abort.signal
    })
      .then(function (res) {
        return res.json().then(function (answer) {
          if (answer.ok) {
            form.hidden = true;
            thanks.hidden = false;
            thanks.focus();
          } else if (!showErrors(answer.fields || {})) {
            // 429: too many messages from this visitor, in the CRM's words.
            showNote(res.status === 429 || res.status === 413 ? answer.error : COULD_NOT_SEND);
          }
        });
      })
      .catch(function () { showNote(COULD_NOT_SEND); })
      .finally(function () {
        // What they typed stays in the form when it couldn't be sent.
        clearTimeout(timer);
        button.disabled = false;
        button.textContent = "Submit";
      });
  });
})();
