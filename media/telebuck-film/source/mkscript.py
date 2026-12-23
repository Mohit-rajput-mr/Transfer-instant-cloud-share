# The script of the film, one line per shot. "text" = captions, "say" = how it is spoken. short: true = also in the vertical cut; "only" = that cut only.
import json
L = [
 ("t_intro", "In 2020, England lost track of nearly 16,000 Covid cases. The reason? Files that were too full.", "In twenty twenty, England lost track of nearly sixteen thousand Covid cases. The reason? Files that were too full.", 1.0, 0.25, "land"),
 ("q_full", "Some spreadsheet data got too big to load. So the extra cases were just left out. And for days, nobody noticed.", None, 0.9, 0.3, "land"),
 ("q_rare", "And that kind of mistake isn't rare. When researchers checked real company spreadsheets, more than eight in ten had errors.", None, 0.85, 0.35, "land"),
 ("q_you", "Now think about your own business. Where does an order live, right now? In a chat? On a sticky note? In a file called: final, final, two?", None, 1.0, 0.4, "land"),
 ("m_hook", "This order is about to disappear. Five suspects. One of them lost it.", None, 1.1, 0.2, "port"),
 ("m_case", "So here's a mystery. A steel factory. One order. And five suspects. We made this factory up. But you might recognize it.", None, 1.0, 0.35, "land"),
 ("m_tue", "Tuesday, 9 a.m. A customer sends a message. 24 tons of beams, by Friday. Keep your eye on it.", "Tuesday, nine A M. A customer sends a message. Twenty-four tons of beams, by Friday. Keep your eye on it.", 0.95, 0.3, "both"),
 ("m_paper", "Sales reads it, and writes it down on paper.", None, 0.9, 0.25, "both"),
 ("m_sheet", "Later, someone types it into the spreadsheet. The one on their own laptop.", None, 0.9, 0.3, "both"),
 ("m_call", "Then somebody calls the yard. It is very loud in the yard.", None, 1.0, 0.45, "both"),
 ("m_board", "So the yard boss wipes off last week, and writes what he heard on the whiteboard.", None, 0.95, 0.35, "both"),
 ("m_friday", "Friday, 8 a.m. The truck is here. The beams are not.", "Friday, eight A M. The truck is here. The beams are not.", 1.05, 0.5, "both"),
 ("m_cost", "The customer is calling. A building site is waiting for steel. And everyone in the office is looking at everyone else.", None, 1.0, 0.4, "land"),
 ("m_guess", "So, who lost the order? The chat? The paper? The spreadsheet? The phone call? Or the whiteboard? Pick one, now.", None, 1.1, 1.6, "both"),
 ("m_rewind", "Okay, let's rewind. The chat had the date, under 40 newer messages. The paper had the amount, under a coffee cup. The spreadsheet had everything, on a laptop that went home on Wednesday.", "Okay, let's rewind. The chat had the date, under forty newer messages. The paper had the amount, under a coffee cup. The spreadsheet had everything, on a laptop that went home on Wednesday.", 0.95, 0.3, "land"),
 ("m_half", "The yard heard about half of it. And the whiteboard? It just said: beams.", None, 1.05, 0.5, "land"),
 ("m_twist", "So nobody lost the order. Everybody had a piece of it. Nobody had the whole thing.", None, 0.95, 0.5, "both"),
 ("m_grow", "And nobody plans it this way. You start with one spreadsheet. Then a second one, for stock. Then a group chat. Then a sticky note that says: don't trust the spreadsheet.", None, 1.05, 0.45, "land"),
 ("s_same", "Now play the same week again. Same factory. Same people. One change: there is only one place to put the order.", None, 1.0, 0.5, "both"),
 ("s_flow", "The message becomes order 1049. Once. Sales sees it. The stockroom sees it. The shop floor sees it on a screen, and marks it when it's cut.", "The message becomes order ten forty-nine. Once. Sales sees it. The stockroom sees it. The shop floor sees it on a screen, and marks it when it's cut.", 0.9, 0.35, "land"),
 ("s_alert", "If steel runs low, it shows up before anybody runs out. And if something is late, you know on Tuesday. Not on Friday.", None, 0.95, 0.35, "land"),
 ("s_truck", "The truck gets booked right there, on the same order. And nobody has to call anybody.", None, 0.95, 0.35, "land"),
 ("s_boss", "And the boss? Checks it from the couch.", None, 1.05, 0.35, "land"),
 ("s_friday", "Friday, 8 a.m. The truck is here. And so are the beams.", "Friday, eight A M. The truck is here. And so are the beams.", 1.1, 0.6, "both"),
 ("p_demo", "And those screens are not movie magic. They're a live demo, called Forge O S. We typed in this exact order to film it.", None, 0.95, 0.35, "both"),
 ("p_click", "You can click it yourself. Open the dashboard. Move a job across the board. Break something, if you like. It's a demo.", None, 1.05, 0.35, "land"),
 ("p_who", "It's made by Telebuck: a small studio that builds software around the way your business already works. Shops. Clinics. Gyms. Hotels. Factories.", "It's made by Tella-buck: a small studio that builds software around the way your business already works. Shops. Clinics. Gyms. Hotels. Factories.", 0.95, 0.35, "land"),
 ("p_more", "Websites, too. Phone apps. And chat helpers that answer your customers at midnight, while you sleep.", None, 0.95, 0.35, "land"),
 ("p_how", "It starts with a free call. Then a plan, in writing, with a fixed price. And then, every Friday, you get to see it working.", None, 0.9, 0.35, "land"),
 ("p_own", "Years of old spreadsheets? They can be imported. And when it's finished, the code is yours. All of it.", None, 0.9, 0.35, "land"),
 ("p_try", "But don't take our word for it. Open the demo. Type in an order. And try to lose it.", None, 1.1, 0.45, "both"),
 ("a_end", "Telebuck dot com. Software that runs your business.", "Tella-buck dot com. Software that runs your business.", 1.05, 0.2, "both"),
]
out = []
for k, t, s, e, g, c in L:
    d = {"key": k, "text": t.replace("Forge O S", "ForgeOS"), "emo": e, "gap": g, "voice": "voices/narr.wav", "cut": c}
    if s or "Forge O S" in t: d["say"] = s or t
    out.append(d)
json.dump(out, open("script.json", "w"), indent=1, ensure_ascii=False)
w = lambda cs: sum(len((d.get("say") or d["text"]).split()) for d in out if d["cut"] in cs)
print("land words", w(("land", "both")), "port words", w(("port", "both")))
