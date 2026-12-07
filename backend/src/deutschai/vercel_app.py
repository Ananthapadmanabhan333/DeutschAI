"""Vercel Python Functions entrypoint for the DeutschAI FastAPI application."""

from deutschai.main import create_app

app = create_app()
