"""Read-only Swiggy Dineout MCP adapter (M0).

Write tools are intentionally absent here until Phase 2 (app/guard.py).
"""

from typing import Any

from fastmcp import Client
from fastmcp.client.transports import StreamableHttpTransport

from app.config import Settings


class DineoutAdapter:
    def __init__(self, settings: Settings, access_token: str) -> None:
        self._url = settings.swiggy_mcp_url
        self._access_token = access_token

    async def _call_tool(self, tool_name: str, arguments: dict[str, Any]) -> Any:
        transport = StreamableHttpTransport(
            url=self._url,
            headers={"Authorization": f"Bearer {self._access_token}"},
        )
        async with Client(transport) as client:
            result = await client.call_tool(tool_name, arguments)
            return result

    async def list_tools(self) -> list[str]:
        transport = StreamableHttpTransport(
            url=self._url,
            headers={"Authorization": f"Bearer {self._access_token}"},
        )
        async with Client(transport) as client:
            tools = await client.list_tools()
            return [tool.name for tool in tools]

    async def search_restaurants(
        self,
        query: str,
        latitude: float,
        longitude: float,
    ) -> Any:
        return await self._call_tool(
            "search_restaurants_dineout",
            {"query": query, "latitude": latitude, "longitude": longitude},
        )

    async def get_restaurant_details(self, restaurant_id: str) -> Any:
        return await self._call_tool(
            "get_restaurant_details",
            {"restaurantId": restaurant_id},
        )

    async def get_available_slots(
        self,
        restaurant_id: str,
        date: str,
        guests: int,
    ) -> Any:
        return await self._call_tool(
            "get_available_slots",
            {"restaurantId": restaurant_id, "date": date, "guests": guests},
        )

    async def get_booking_status(self, order_id: str) -> Any:
        return await self._call_tool(
            "get_booking_status",
            {"orderId": order_id},
        )
