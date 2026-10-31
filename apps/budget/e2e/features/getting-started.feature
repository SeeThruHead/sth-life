Feature: Getting started
  A new account names its budget, then opens on this month's budget. The budget lives in the phone's store
  and reaches the server, so it is still there after a reload.

  Scenario: A new account starts a budget and sees this month with nothing to assign
    Given I sign up
    When I start the budget "Household"
    Then Ready to Assign is "$0.00"
    And the server stores the phone's "v1.BudgetCreated"
    When I reload the page
    Then Ready to Assign is "$0.00"

  Scenario: A budget needs a name
    Given I sign up
    When I start the budget ""
    Then I see "Name the budget"

  Scenario: Switching the theme is saved on the server
    Given I have a budget
    When I go to "Settings"
    And I choose the "Dark" theme
    Then the "SavePreferences" trace reaches the database through "UpdatePreferences"

  Scenario: Connecting an agent shows the token once
    Given I have a budget
    When I go to "Settings"
    And I create the agent token "Claude Code"
    Then I see "Copy this now. It won't be shown again."
    And the "CreateToken" trace reaches the database through "CreateApiToken"
