"""
Fresh Drop — Self-Service Laundromat Telegram Bot (aiogram v3)

Required environment variables:
  BOT_TOKEN     Telegram Bot API token from @BotFather
  MINI_APP_URL  Public HTTPS URL where fresh_drop_mini_app.html is hosted
"""

import asyncio
import html
import json
import logging
import os
from typing import Any

from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import KeyboardButton, Message, ReplyKeyboardMarkup, WebAppInfo

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("fresh_drop_bot")

router = Router()

BTN_OPEN_APP = "🧺 Open Fresh Drop Mini App"
BTN_PRICES_HOURS = "💵 Prices & Hours"
BTN_LOCATION = "📍 Location"


def build_main_keyboard(mini_app_url: str) -> ReplyKeyboardMarkup:
    """Build the main reply keyboard launching the Fresh Drop Mini App."""
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(
                    text=BTN_OPEN_APP,
                    web_app=WebAppInfo(url=mini_app_url),
                )
            ],
            [
                KeyboardButton(text=BTN_PRICES_HOURS),
                KeyboardButton(text=BTN_LOCATION),
            ],
        ],
        resize_keyboard=True,
        input_field_placeholder="Choose an option or open Fresh Drop...",
    )


def format_currency(amount: Any) -> str:
    """Safely format a numeric dollar amount."""
    try:
        return f"${float(amount):.2f}"
    except (TypeError, ValueError):
        return "$0.00"


def format_order_receipt(payload: dict[str, Any]) -> str:
    """Validate and format an incoming Mini App order payload into an HTML receipt."""
    if not isinstance(payload, dict):
        raise ValueError("Order payload must be a JSON object.")

    machine = html.escape(str(payload.get("machine") or "Unassigned"))
    slot = html.escape(str(payload.get("slot") or "Now (15m)"))
    locker_pin = html.escape(str(payload.get("locker_pin") or "0000"))

    raw_cart = payload.get("cart")
    if not isinstance(raw_cart, list) or len(raw_cart) == 0:
        raise ValueError("Order payload is missing cart items.")

    cart_lines: list[str] = []
    for item in raw_cart:
        if not isinstance(item, dict):
            continue
        name = html.escape(str(item.get("name") or item.get("id") or "Service"))
        qty = int(item.get("qty") or 1)
        line_total = item.get("line_total")
        if line_total is None:
            line_total = float(item.get("unit_price") or 0) * qty
        cart_lines.append(f"• {qty}× {name} — {format_currency(line_total)}")

    if not cart_lines:
        raise ValueError("Cart contains no valid items.")

    raw_addons = payload.get("addons") or []
    addon_lines: list[str] = []
    if isinstance(raw_addons, list):
        for addon in raw_addons:
            if isinstance(addon, dict):
                addon_name = html.escape(str(addon.get("name") or addon.get("id") or "Add-On"))
                addon_price = float(addon.get("price") or 0)
                price_str = "Free" if addon_price == 0 else format_currency(addon_price)
                addon_lines.append(f"• {addon_name} ({price_str})")
            elif isinstance(addon, str):
                addon_lines.append(f"• {html.escape(addon)}")

    addons_block = "\n".join(addon_lines) if addon_lines else "• None"
    discount = float(payload.get("discount") or 0)
    promo_code = payload.get("promo_code")
    total_due = format_currency(payload.get("total"))

    discount_line = ""
    if discount > 0:
        code_label = html.escape(str(promo_code or "FRESH50"))
        discount_line = f"\n🏷 <b>Promo ({code_label}):</b> -{format_currency(discount)}"

    return (
        "🧺 <b>Fresh Drop — Order Confirmed!</b>\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        f"⚙️ <b>Reserved Machine:</b> {machine}\n"
        f"🕒 <b>Arrival Window:</b> {slot}\n"
        f"🔐 <b>Personal Locker PIN:</b> <code>#{locker_pin}</code>\n\n"
        "<b>Services:</b>\n"
        f"{chr(10).join(cart_lines)}\n\n"
        "<b>Add-Ons &amp; Perks:</b>\n"
        f"{addons_block}"
        f"{discount_line}\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        f"💳 <b>Total Due:</b> {total_due}\n\n"
        "Show or enter your locker PIN at the kiosk when you arrive. "
        "We'll hold your machine for your selected window!"
    )


def get_prices_and_hours_text() -> str:
    return (
        "💵 <b>Fresh Drop — Menu, Prices &amp; Hours</b>\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        "<b>Self-Service Machines:</b>\n"
        "• <b>Standard Wash (8–10 kg):</b> $4.00 · 35–40 min · Eco 30–40°C default\n"
        "• <b>Commercial Dry (10–12 kg):</b> $2.50 · 35–40 min · Gentle high-flow heat\n"
        "• <b>Wash + Dry Combo (BEST VALUE):</b> $6.00 · 70–80 min · Off-peak bundle\n\n"
        "<b>Add-Ons &amp; Free Perks:</b>\n"
        "• Detergent Pod: +$1.00\n"
        "• Hot Coffee / Tea: +$1.50\n"
        "• Personal Locker: Free\n"
        "• Wi-Fi &amp; Charging: Free\n\n"
        "🕒 <b>Operating Hours:</b> 7:00 AM – 10:00 PM daily\n"
        "🎁 <b>Promo Code:</b> Use <code>FRESH50</code> in the Mini App for 50% off your first wash (up to $2.00 off)!\n"
        "⭐ <b>Loyalty Card:</b> 10th wash is free."
    )


def get_location_text() -> str:
    return (
        "📍 <b>Fresh Drop Location</b>\n"
        "━━━━━━━━━━━━━━━━━━━━\n"
        "Ground-floor storefront right next to the student dorms &amp; residential apartments.\n\n"
        "• Step-free street-level access with laundry cart bay\n"
        "• Free Wi-Fi, study seating &amp; charging outlets inside\n"
        "• Open daily: <b>7:00 AM – 10:00 PM</b>"
    )


@router.message(CommandStart())
async def handle_start(message: Message) -> None:
    mini_app_url = os.getenv("MINI_APP_URL", "").strip()
    if not mini_app_url:
        await message.answer(
            "Welcome to <b>Fresh Drop</b>! MINI_APP_URL is not configured on the server yet."
        )
        return

    user_name = html.escape(message.from_user.first_name) if message.from_user else "there"
    welcome_text = (
        f"👋 Hey {user_name}, welcome to <b>Fresh Drop</b>!\n\n"
        "Skip the wait at our self-service laundromat:\n"
        "• Check live washer &amp; dryer availability\n"
        "• Reserve Standard Wash, Commercial Dry, or Wash + Dry Combo\n"
        "• Grab detergent pods, coffee/tea, and a free personal locker\n\n"
        "Tap <b>🧺 Open Fresh Drop Mini App</b> below to book your machine in seconds."
    )
    await message.answer(
        welcome_text,
        reply_markup=build_main_keyboard(mini_app_url),
    )


@router.message(Command("prices"))
@router.message(F.text == BTN_PRICES_HOURS)
async def handle_prices(message: Message) -> None:
    await message.answer(get_prices_and_hours_text())


@router.message(Command("location"))
@router.message(F.text == BTN_LOCATION)
async def handle_location(message: Message) -> None:
    await message.answer(get_location_text())


@router.message(F.web_app_data)
async def handle_web_app_data(message: Message) -> None:
    if not message.web_app_data or not message.web_app_data.data:
        await message.answer(
            "⚠️ We received an empty order from the Mini App. Please try checking out again."
        )
        return

    raw_data = message.web_app_data.data
    try:
        payload = json.loads(raw_data)
        receipt = format_order_receipt(payload)
    except (json.JSONDecodeError, TypeError, ValueError, KeyError) as exc:
        logger.warning("Failed to parse web_app_data payload: %s | raw=%r", exc, raw_data)
        await message.answer(
            "⚠️ Sorry, we couldn't read your order details cleanly. "
            "Please reopen the Fresh Drop Mini App and submit your reservation again."
        )
        return

    await message.answer(receipt)


async def main() -> None:
    bot_token = os.getenv("BOT_TOKEN", "").strip()
    mini_app_url = os.getenv("MINI_APP_URL", "").strip()

    if not bot_token:
        raise RuntimeError("Missing BOT_TOKEN environment variable.")
    if not mini_app_url:
        raise RuntimeError("Missing MINI_APP_URL environment variable.")

    bot = Bot(
        token=bot_token,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dp = Dispatcher()
    dp.include_router(router)

    logger.info("Starting Fresh Drop bot (Mini App URL: %s)", mini_app_url)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
