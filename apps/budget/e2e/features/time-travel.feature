@travel
Feature: Time travel
  In a sandbox the suite's date moves forward from Settings. Every app moves together, whatever came due in
  between is entered before the page comes back, and a banner shows the travelled day on every screen.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"

  Scenario: Travelling past a schedule's date enters it
    When I schedule "Landlord" spending "1200.00" in "Rent" every "Every month" from tomorrow on "Chequing"
    And the server stores the phone's "v1.ScheduleSaved"
    And I go to "Settings"
    And I travel "A day" forward
    Then the time travel banner shows the day I travelled to
    And the register on "Chequing" comes to show the entered "Landlord"
    And the register has an uncleared "Landlord" of "$1,200.00" in "Rent" with the memo ""
    And the account "Chequing" shows "-$200.00"
