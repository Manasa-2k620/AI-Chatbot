
import os
import json
from pathlib import Path

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST, require_GET

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .models import Conversation, Message


load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@csrf_exempt
@require_POST
def chat(request):
    try:
        data = json.loads(request.body)

        user_message = data.get("message", "").strip()
        conversation_id = data.get("conversation_id")

        if not user_message:
            return JsonResponse(
                {"error": "Message cannot be empty"},
                status=400
            )

        if conversation_id:
            conversation = Conversation.objects.get(
                id=conversation_id
            )
        else:
            conversation = Conversation.objects.create(
                title=user_message[:60]
            )

        # Save user message
        Message.objects.create(
            conversation=conversation,
            role="user",
            content=user_message
        )

        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            return JsonResponse(
                {"error": "Gemini API key is missing"},
                status=500
            )

        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=30000,
                retry_options=types.HttpRetryOptions(
                    attempts=2,
                    initial_delay=1.0,
                    max_delay=2.0,
                    http_status_codes=[503]
                )
            )
        )

        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=user_message,
            config=types.GenerateContentConfig(
                max_output_tokens=512
            )
        )

        if not response.text:
            return JsonResponse(
                {"error": "AI returned an empty response"},
                status=502
            )

        ai_reply = response.text

        # Save AI response
        Message.objects.create(
            conversation=conversation,
            role="ai",
            content=ai_reply
        )

        conversation.save()

        return JsonResponse({
            "conversation_id": conversation.id,
            "reply": ai_reply
        })

    except Conversation.DoesNotExist:
        return JsonResponse(
            {"error": "Conversation not found"},
            status=404
        )

    except Exception as e:
        print("Chatbot error:", str(e))

        return JsonResponse({
            "error": "Unable to generate a response. Please try again."
        }, status=500)


@require_GET
def conversations(request):
    chats = Conversation.objects.order_by("-updated_at")

    data = [
        {
            "id": chat.id,
            "title": chat.title,
            "created_at": chat.created_at,
        }
        for chat in chats
    ]

    return JsonResponse({"conversations": data})


@require_GET
def conversation_messages(request, conversation_id):
    try:
        conversation = Conversation.objects.get(id=conversation_id)

        messages = conversation.messages.order_by("created_at")

        data = [
            {
                "id": message.id,
                "role": message.role,
                "content": message.content,
                "created_at": message.created_at,
            }
            for message in messages
        ]

        return JsonResponse({
            "conversation_id": conversation.id,
            "messages": data
        })

    except Conversation.DoesNotExist:
        return JsonResponse(
            {"error": "Conversation not found"},
            status=404
        )
@csrf_exempt
def delete_conversation(request, conversation_id):
    if request.method != "DELETE":
        return JsonResponse(
            {"error": "Only DELETE method is allowed"},
            status=405
        )

    try:
        conversation = Conversation.objects.get(id=conversation_id)
        conversation.delete()

        return JsonResponse({
            "message": "Conversation deleted successfully"
        })

    except Conversation.DoesNotExist:
        return JsonResponse(
            {"error": "Conversation not found"},
            status=404
        )