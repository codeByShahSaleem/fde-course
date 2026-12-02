from fastapi.testclient import TestClient

from orders_api.main import app

client = TestClient(app)


def test_root_points_to_the_docs():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["docs"] == "/docs"


def test_get_an_order():
    response = client.get("/orders/A101")
    assert response.status_code == 200
    assert response.json()["customer"] == "Noor Foods"


def test_missing_order_is_404():
    response = client.get("/orders/A999")
    assert response.status_code == 404
    assert response.json()["detail"] == "Order A999 not found"


def test_unknown_status_is_rejected():
    response = client.get("/orders", params={"status": "lost"})
    assert response.status_code == 422


def test_create_an_order():
    response = client.post(
        "/orders", json={"customer": "Zara Textiles", "total": 3900}
    )
    assert response.status_code == 201
    order = response.json()
    assert order["status"] == "pending"

    response = client.get(f"/orders/{order['id']}")
    assert response.json()["customer"] == "Zara Textiles"


def test_negative_total_is_rejected():
    response = client.post(
        "/orders", json={"customer": "Zara Textiles", "total": -200}
    )
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", "total"]
