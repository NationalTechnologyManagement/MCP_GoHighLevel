# GoHighLevel MCP Server

An MCP (Model Context Protocol) server that provides comprehensive access to the GoHighLevel CRM API v2 with 101 tools across 19 categories. This server enables LLMs to manage contacts, conversations, calendars, opportunities, workflows, forms, funnels, blogs, custom fields, and more through GoHighLevel's REST API.

## Features

### Tools (101 operations)

| Category | Tools |
|---|---|
| **Configuration** | `ghl_configure`, `ghl_status` |
| **Contacts** | `ghl_search_contacts`, `ghl_get_contact`, `ghl_create_contact`, `ghl_update_contact`, `ghl_delete_contact`, `ghl_add_contact_tags`, `ghl_remove_contact_tags` |
| **Conversations** | `ghl_search_conversations`, `ghl_get_conversation`, `ghl_get_messages`, `ghl_send_message`, `ghl_update_message_status` |
| **Calendars** | `ghl_list_calendars`, `ghl_get_calendar`, `ghl_get_appointments`, `ghl_get_appointment`, `ghl_create_appointment`, `ghl_update_appointment`, `ghl_delete_appointment` |
| **Opportunities** | `ghl_list_pipelines`, `ghl_search_opportunities`, `ghl_get_opportunity`, `ghl_create_opportunity`, `ghl_update_opportunity`, `ghl_delete_opportunity` |
| **Tasks** | `ghl_get_tasks`, `ghl_create_task`, `ghl_update_task`, `ghl_delete_task` |
| **Notes** | `ghl_get_notes`, `ghl_create_note`, `ghl_update_note`, `ghl_delete_note` |
| **Users** | `ghl_list_users`, `ghl_get_user` |
| **Social Planner** | `ghl_social_get_posts`, `ghl_social_get_post`, `ghl_social_create_post`, `ghl_social_edit_post`, `ghl_social_delete_post`, `ghl_social_bulk_delete_posts`, `ghl_social_get_accounts`, `ghl_social_delete_account`, `ghl_social_get_categories`, `ghl_social_get_tags`, `ghl_social_get_statistics`, `ghl_social_get_csv_posts` |
| **Email Templates** | `ghl_email_list_templates`, `ghl_email_create_template`, `ghl_email_update_template`, `ghl_email_delete_template` |
| **Email Campaigns** | `ghl_email_list_campaigns` |
| **Location Templates** | `ghl_list_location_templates` |
| **Workflows** | `ghl_list_workflows`, `ghl_get_workflow` |
| **Forms** | `ghl_list_forms`, `ghl_get_form_submissions` |
| **Surveys** | `ghl_list_surveys`, `ghl_get_survey_submissions` |
| **Businesses** | `ghl_list_businesses`, `ghl_get_business`, `ghl_create_business`, `ghl_update_business`, `ghl_delete_business` |
| **Custom Fields** | `ghl_list_custom_fields`, `ghl_get_custom_field`, `ghl_create_custom_field`, `ghl_update_custom_field`, `ghl_delete_custom_field` |
| **Custom Values** | `ghl_list_custom_values`, `ghl_get_custom_value`, `ghl_create_custom_value`, `ghl_update_custom_value`, `ghl_delete_custom_value` |
| **Tags** | `ghl_list_tags`, `ghl_create_tag`, `ghl_delete_tag` |
| **Funnels** | `ghl_list_funnels`, `ghl_get_funnel`, `ghl_list_funnel_pages` |
| **Media** | `ghl_list_media`, `ghl_upload_media`, `ghl_delete_media` |
| **Blogs** | `ghl_list_blogs`, `ghl_list_blog_posts`, `ghl_get_blog_post`, `ghl_create_blog_post`, `ghl_update_blog_post`, `ghl_list_blog_authors`, `ghl_list_blog_categories` |
| **Documents** | `ghl_list_documents`, `ghl_get_document`, `ghl_create_document`, `ghl_delete_document` |
| **Custom Objects** | `ghl_list_custom_objects`, `ghl_get_custom_object`, `ghl_create_custom_object`, `ghl_update_custom_object`, `ghl_search_custom_object_records` |

## Prerequisites

- Node.js 18+
- A GoHighLevel account with API access
- A Private Integration Token or OAuth access token

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build

```bash
npm run build
```

### 3. Configure environment variables

```bash
export GHL_API_TOKEN="your-api-token-here"
export GHL_LOCATION_ID="your-location-id-here"
```

Or configure at runtime using the `ghl_configure` tool.

### 4. Run

**stdio transport** (default, for local use with Claude Desktop, Claude Code, etc.):

```bash
npm start
```

**HTTP transport** (for remote/multi-client use):

```bash
TRANSPORT=http PORT=3000 npm start
```

**HTTP with auth token** (recommended for public deployments like Railway):

```bash
TRANSPORT=http PORT=3000 MCP_AUTH_TOKEN=your-secret-token npm start
```

When `MCP_AUTH_TOKEN` is set, all `/mcp` requests must include `Authorization: Bearer <token>`. The `/health` endpoint remains unauthenticated.

## Integration with Claude Desktop

Add to your Claude Desktop `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "gohighlevel": {
      "command": "node",
      "args": ["/path/to/gohighlevel-mcp-server/dist/index.js"],
      "env": {
        "GHL_API_TOKEN": "your-api-token-here",
        "GHL_LOCATION_ID": "your-location-id-here"
      }
    }
  }
}
```

## Integration with Claude Code

```bash
claude mcp add gohighlevel -- node /path/to/gohighlevel-mcp-server/dist/index.js
```

Set environment variables before running, or use `ghl_configure` at runtime.

## Authentication

GoHighLevel API v2 supports two authentication methods:

1. **Private Integration Token** (recommended for internal tools): Generate from Agency Settings → Private Integrations
2. **OAuth 2.0 Access Token**: For marketplace apps with broader distribution

Both are passed as Bearer tokens. The server uses the `Version: 2021-07-28` API header.

### Rate Limits

- **Burst**: 100 requests per 10 seconds per app per location
- **Daily**: 200,000 requests per day per app per location

## API Base URL

All requests go to: `https://services.leadconnectorhq.com`

## Example Usage

Once connected, you can ask Claude things like:

- "Search for contacts with the tag 'VIP'"
- "Create a new contact for John Smith with email john@example.com"
- "Show me all open opportunities in the sales pipeline"
- "Send an SMS to contact ID xyz saying 'Your appointment is confirmed'"
- "List all upcoming appointments for this week"
- "Create a task for contact xyz to follow up by Friday"
- "What pipelines do we have? Show me their stages"
- "Show me all connected social media accounts"
- "Create a social post for Facebook and Instagram saying 'Check out our new services!'"
- "Schedule a social post for next Monday at 9am"
- "List all published social posts from last week"
- "Get social media statistics for the last 30 days"
- "List all email templates"
- "Create a new email template with the name 'Welcome Email'"
- "Show me all email campaigns and their stats"
- "List all workflows in this location"
- "Show me all form submissions from the contact form"
- "Create a new business called 'Acme Corp'"
- "List all custom fields for contacts"
- "Show all tags in this location"
- "List all funnels and their pages"
- "Upload this image to the media library"
- "Create a new blog post titled 'Spring Update'"
- "List all documents"
- "Search custom object records in the 'products' object"

## License

ISC
